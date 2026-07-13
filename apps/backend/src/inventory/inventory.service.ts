import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { StockMovementType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateWarehouseDto } from './dto/warehouse.dto';
import {
  StockAdjustmentDto,
  StockInDto,
  StockOutDto,
  StockTransferDto,
} from './dto/stock-movement.dto';
import { PaginationDto, paginate } from '../common/dto/pagination.dto';

export interface OrderStockLine {
  productId: string;
  quantity: number;
}

@Injectable()
export class InventoryService {
  constructor(private readonly prisma: PrismaService) {}

  // -- Warehouses -----------------------------------------------------------

  createWarehouse(dto: CreateWarehouseDto) {
    return this.prisma.warehouse.create({ data: dto });
  }

  warehouses() {
    return this.prisma.warehouse.findMany({ where: { isActive: true } });
  }

  private async getOrCreateStockItem(productId: string, warehouseId: string) {
    return this.prisma.stockItem.upsert({
      where: { productId_warehouseId: { productId, warehouseId } },
      update: {},
      create: { productId, warehouseId },
    });
  }

  // -- Manual stock operations ----------------------------------------------

  async stockIn(dto: StockInDto, performedById: string) {
    const stockItem = await this.getOrCreateStockItem(dto.productId, dto.warehouseId);
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.stockItem.update({
        where: { id: stockItem.id },
        data: { currentStock: { increment: dto.quantity } },
      });
      await tx.stockMovement.create({
        data: {
          stockItemId: stockItem.id,
          type: StockMovementType.STOCK_IN,
          quantity: dto.quantity,
          reason: dto.reason,
          performedById,
        },
      });
      return updated;
    });
  }

  async stockOut(dto: StockOutDto, performedById: string) {
    const stockItem = await this.getOrCreateStockItem(dto.productId, dto.warehouseId);
    if (stockItem.currentStock < dto.quantity) {
      throw new BadRequestException('Insufficient stock for this warehouse');
    }
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.stockItem.update({
        where: { id: stockItem.id },
        data: { currentStock: { decrement: dto.quantity } },
      });
      await tx.stockMovement.create({
        data: {
          stockItemId: stockItem.id,
          type: StockMovementType.STOCK_OUT,
          quantity: dto.quantity,
          reason: dto.reason,
          performedById,
        },
      });
      return updated;
    });
  }

  async adjust(dto: StockAdjustmentDto, performedById: string) {
    const stockItem = await this.getOrCreateStockItem(dto.productId, dto.warehouseId);
    const delta = dto.newQuantity - stockItem.currentStock;
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.stockItem.update({
        where: { id: stockItem.id },
        data: { currentStock: dto.newQuantity },
      });
      await tx.stockMovement.create({
        data: {
          stockItemId: stockItem.id,
          type: StockMovementType.ADJUSTMENT,
          quantity: delta,
          reason: dto.reason,
          performedById,
        },
      });
      return updated;
    });
  }

  async transfer(dto: StockTransferDto, performedById: string) {
    if (dto.fromWarehouseId === dto.toWarehouseId) {
      throw new BadRequestException('Source and destination warehouse must differ');
    }
    const fromItem = await this.getOrCreateStockItem(dto.productId, dto.fromWarehouseId);
    if (fromItem.currentStock - fromItem.reservedStock < dto.quantity) {
      throw new BadRequestException('Insufficient available stock to transfer');
    }
    const toItem = await this.getOrCreateStockItem(dto.productId, dto.toWarehouseId);

    return this.prisma.$transaction(async (tx) => {
      await tx.stockItem.update({
        where: { id: fromItem.id },
        data: { currentStock: { decrement: dto.quantity } },
      });
      await tx.stockItem.update({
        where: { id: toItem.id },
        data: { currentStock: { increment: dto.quantity } },
      });
      await tx.stockMovement.create({
        data: {
          stockItemId: fromItem.id,
          type: StockMovementType.TRANSFER_OUT,
          quantity: dto.quantity,
          reason: `Transfer to warehouse ${dto.toWarehouseId}`,
          performedById,
        },
      });
      await tx.stockMovement.create({
        data: {
          stockItemId: toItem.id,
          type: StockMovementType.TRANSFER_IN,
          quantity: dto.quantity,
          reason: `Transfer from warehouse ${dto.fromWarehouseId}`,
          performedById,
        },
      });
      return { fromItem: fromItem.id, toItem: toItem.id, quantity: dto.quantity };
    });
  }

  // -- Order-driven reservation lifecycle -------------------------------------
  // Reservation is split across warehouses (most-available first) so a single
  // order can be satisfied even when no single warehouse holds the full qty.

  async reserveStockForOrder(
    orderId: string,
    lines: OrderStockLine[],
    performedById: string,
  ) {
    return this.prisma.$transaction(async (tx) => {
      for (const line of lines) {
        const stockItems = await tx.stockItem.findMany({
          where: { productId: line.productId },
          orderBy: { currentStock: 'desc' },
        });
        let remaining = line.quantity;
        const allocations: { stockItemId: string; qty: number }[] = [];

        for (const item of stockItems) {
          const available = item.currentStock - item.reservedStock;
          if (available <= 0) continue;
          const allocate = Math.min(available, remaining);
          allocations.push({ stockItemId: item.id, qty: allocate });
          remaining -= allocate;
          if (remaining === 0) break;
        }

        if (remaining > 0) {
          throw new BadRequestException(
            `Insufficient available stock for product ${line.productId}`,
          );
        }

        for (const allocation of allocations) {
          await tx.stockItem.update({
            where: { id: allocation.stockItemId },
            data: { reservedStock: { increment: allocation.qty } },
          });
          await tx.stockMovement.create({
            data: {
              stockItemId: allocation.stockItemId,
              type: StockMovementType.RESERVED,
              quantity: allocation.qty,
              referenceOrderId: orderId,
              performedById,
            },
          });
        }
      }
    });
  }

  async releaseReservedStock(orderId: string, performedById: string) {
    return this.prisma.$transaction(async (tx) => {
      const reservations = await tx.stockMovement.findMany({
        where: { referenceOrderId: orderId, type: StockMovementType.RESERVED },
      });
      for (const reservation of reservations) {
        await tx.stockItem.update({
          where: { id: reservation.stockItemId },
          data: { reservedStock: { decrement: reservation.quantity } },
        });
        await tx.stockMovement.create({
          data: {
            stockItemId: reservation.stockItemId,
            type: StockMovementType.RELEASED,
            quantity: reservation.quantity,
            referenceOrderId: orderId,
            performedById,
          },
        });
      }
    });
  }

  /** Converts previously-reserved stock into a real stock-out when an order dispatches. */
  async fulfillReservedStock(orderId: string, performedById: string) {
    return this.prisma.$transaction(async (tx) => {
      const reservations = await tx.stockMovement.findMany({
        where: { referenceOrderId: orderId, type: StockMovementType.RESERVED },
      });
      for (const reservation of reservations) {
        await tx.stockItem.update({
          where: { id: reservation.stockItemId },
          data: {
            currentStock: { decrement: reservation.quantity },
            reservedStock: { decrement: reservation.quantity },
          },
        });
        await tx.stockMovement.create({
          data: {
            stockItemId: reservation.stockItemId,
            type: StockMovementType.STOCK_OUT,
            quantity: reservation.quantity,
            referenceOrderId: orderId,
            reason: 'Dispatched',
            performedById,
          },
        });
      }
    });
  }

  // -- Reporting --------------------------------------------------------------

  async lowStockAlerts() {
    const items = await this.prisma.stockItem.findMany({
      include: { product: true, warehouse: true },
    });
    return items
      .filter((i) => i.currentStock - i.reservedStock <= i.lowStockThreshold)
      .map((i) => ({
        ...i,
        availableStock: i.currentStock - i.reservedStock,
      }));
  }

  async history(query: PaginationDto, productId?: string, warehouseId?: string) {
    const where = {
      ...(productId || warehouseId
        ? {
            stockItem: {
              ...(productId ? { productId } : {}),
              ...(warehouseId ? { warehouseId } : {}),
            },
          }
        : {}),
    };
    const [items, total] = await Promise.all([
      this.prisma.stockMovement.findMany({
        where,
        skip: query.skip,
        take: query.limit,
        orderBy: { createdAt: 'desc' },
        include: {
          stockItem: { include: { product: true, warehouse: true } },
          performedBy: { select: { id: true, name: true } },
        },
      }),
      this.prisma.stockMovement.count({ where }),
    ]);
    return paginate(items, total, query.page, query.limit);
  }

  async findStockItem(productId: string, warehouseId: string) {
    const item = await this.prisma.stockItem.findUnique({
      where: { productId_warehouseId: { productId, warehouseId } },
    });
    if (!item) throw new NotFoundException('Stock item not found');
    return item;
  }
}
