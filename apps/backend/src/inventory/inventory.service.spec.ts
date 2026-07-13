import { BadRequestException } from '@nestjs/common';
import { StockMovementType } from '@prisma/client';
import { InventoryService } from './inventory.service';

interface FakeStockItem {
  id: string;
  productId: string;
  warehouseId: string;
  currentStock: number;
  reservedStock: number;
}

interface FakeMovement {
  id: string;
  stockItemId: string;
  type: StockMovementType;
  quantity: number;
  referenceOrderId?: string;
}

/**
 * Builds a fake Prisma client whose `$transaction` runs the callback against
 * an in-memory copy of the given stock items — good enough to exercise the
 * real allocation/rollback logic in InventoryService without a database.
 */
function createFakePrisma(initialStockItems: FakeStockItem[]) {
  const stockItems: FakeStockItem[] = initialStockItems.map((s) => ({ ...s }));
  const movements: FakeMovement[] = [];
  let movementSeq = 0;

  const txMock = {
    stockItem: {
      findMany: jest.fn(async ({ where }: any) => {
        return stockItems
          .filter((s) => (where?.productId ? s.productId === where.productId : true))
          .sort((a, b) => b.currentStock - a.currentStock)
          .map((s) => ({ ...s }));
      }),
      update: jest.fn(async ({ where, data }: any) => {
        const item = stockItems.find((s) => s.id === where.id)!;
        if (data.currentStock?.increment) item.currentStock += data.currentStock.increment;
        if (data.currentStock?.decrement) item.currentStock -= data.currentStock.decrement;
        if (data.reservedStock?.increment) item.reservedStock += data.reservedStock.increment;
        if (data.reservedStock?.decrement) item.reservedStock -= data.reservedStock.decrement;
        return { ...item };
      }),
      upsert: jest.fn(async ({ where }: any) => {
        const item = stockItems.find(
          (s) =>
            s.productId === where.productId_warehouseId.productId &&
            s.warehouseId === where.productId_warehouseId.warehouseId,
        )!;
        return { ...item };
      }),
    },
    stockMovement: {
      findMany: jest.fn(async ({ where }: any) => {
        return movements.filter(
          (m) =>
            (!where.referenceOrderId || m.referenceOrderId === where.referenceOrderId) &&
            (!where.type || m.type === where.type),
        );
      }),
      create: jest.fn(async ({ data }: any) => {
        const movement: FakeMovement = { id: `mv-${++movementSeq}`, ...data };
        movements.push(movement);
        return movement;
      }),
    },
  };

  const prisma = {
    $transaction: jest.fn(async (cb: (tx: typeof txMock) => Promise<unknown>) => cb(txMock)),
  };

  return { prisma, stockItems, movements };
}

describe('InventoryService', () => {
  describe('reserveStockForOrder', () => {
    it('allocates from a single warehouse when it has enough stock', async () => {
      const { prisma, stockItems } = createFakePrisma([
        { id: 'stock-1', productId: 'p1', warehouseId: 'w1', currentStock: 100, reservedStock: 0 },
      ]);
      const service = new InventoryService(prisma as any);

      await service.reserveStockForOrder('order-1', [{ productId: 'p1', quantity: 30 }], 'user-1');

      expect(stockItems[0].reservedStock).toBe(30);
      expect(stockItems[0].currentStock).toBe(100); // reservation never touches currentStock
    });

    it('splits a reservation across warehouses, most-stocked first', async () => {
      const { prisma, stockItems, movements } = createFakePrisma([
        { id: 'stock-a', productId: 'p1', warehouseId: 'w-small', currentStock: 20, reservedStock: 0 },
        { id: 'stock-b', productId: 'p1', warehouseId: 'w-big', currentStock: 80, reservedStock: 0 },
      ]);
      const service = new InventoryService(prisma as any);

      await service.reserveStockForOrder('order-1', [{ productId: 'p1', quantity: 90 }], 'user-1');

      const big = stockItems.find((s) => s.id === 'stock-b')!;
      const small = stockItems.find((s) => s.id === 'stock-a')!;
      expect(big.reservedStock).toBe(80); // most-stocked warehouse drained first
      expect(small.reservedStock).toBe(10); // remainder from the other warehouse
      expect(movements.filter((m) => m.type === StockMovementType.RESERVED)).toHaveLength(2);
    });

    it('throws and allocates nothing when total availability is insufficient', async () => {
      const { prisma, stockItems } = createFakePrisma([
        { id: 'stock-1', productId: 'p1', warehouseId: 'w1', currentStock: 10, reservedStock: 0 },
      ]);
      const service = new InventoryService(prisma as any);

      await expect(
        service.reserveStockForOrder('order-1', [{ productId: 'p1', quantity: 50 }], 'user-1'),
      ).rejects.toBeInstanceOf(BadRequestException);
      // Nothing should be committed for an order that can't be fully reserved.
      expect(stockItems[0].reservedStock).toBe(0);
    });

    it('ignores warehouses that are already fully reserved', async () => {
      const { prisma, stockItems } = createFakePrisma([
        { id: 'stock-1', productId: 'p1', warehouseId: 'w1', currentStock: 50, reservedStock: 50 },
        { id: 'stock-2', productId: 'p1', warehouseId: 'w2', currentStock: 20, reservedStock: 0 },
      ]);
      const service = new InventoryService(prisma as any);

      await service.reserveStockForOrder('order-1', [{ productId: 'p1', quantity: 15 }], 'user-1');

      expect(stockItems.find((s) => s.id === 'stock-1')!.reservedStock).toBe(50); // untouched
      expect(stockItems.find((s) => s.id === 'stock-2')!.reservedStock).toBe(15);
    });
  });

  describe('releaseReservedStock', () => {
    it('reverts a prior reservation back to available stock', async () => {
      const { prisma, stockItems } = createFakePrisma([
        { id: 'stock-1', productId: 'p1', warehouseId: 'w1', currentStock: 100, reservedStock: 0 },
      ]);
      const service = new InventoryService(prisma as any);

      await service.reserveStockForOrder('order-1', [{ productId: 'p1', quantity: 40 }], 'user-1');
      expect(stockItems[0].reservedStock).toBe(40);

      await service.releaseReservedStock('order-1', 'user-1');
      expect(stockItems[0].reservedStock).toBe(0);
      expect(stockItems[0].currentStock).toBe(100);
    });
  });

  describe('fulfillReservedStock', () => {
    it('converts a reservation into an actual stock-out on dispatch', async () => {
      const { prisma, stockItems, movements } = createFakePrisma([
        { id: 'stock-1', productId: 'p1', warehouseId: 'w1', currentStock: 100, reservedStock: 0 },
      ]);
      const service = new InventoryService(prisma as any);

      await service.reserveStockForOrder('order-1', [{ productId: 'p1', quantity: 25 }], 'user-1');
      await service.fulfillReservedStock('order-1', 'user-1');

      expect(stockItems[0].currentStock).toBe(75);
      expect(stockItems[0].reservedStock).toBe(0);
      expect(movements.some((m) => m.type === StockMovementType.STOCK_OUT && m.quantity === 25)).toBe(true);
    });
  });
});
