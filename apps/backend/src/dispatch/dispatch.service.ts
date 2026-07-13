import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { DocumentType, OrderStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { OrdersService } from '../orders/orders.service';
import { InventoryService } from '../inventory/inventory.service';
import { WhatsappService } from '../whatsapp/whatsapp.service';
import { StorageService } from '../documents/storage.service';
import { PdfService } from '../documents/pdf.service';
import { DispatchDetailsDto } from './dto/dispatch.dto';
import { generateSequenceCode } from '../common/utils/code-generator.util';

@Injectable()
export class DispatchService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ordersService: OrdersService,
    private readonly inventory: InventoryService,
    private readonly whatsapp: WhatsappService,
    private readonly storage: StorageService,
    private readonly pdf: PdfService,
  ) {}

  private async getOrderOrThrow(orderId: string) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { items: { include: { product: true } }, customer: true, dispatch: true },
    });
    if (!order) throw new NotFoundException('Order not found');
    return order;
  }

  async startPacking(orderId: string, userId: string) {
    const order = await this.getOrderOrThrow(orderId);
    if (order.status !== OrderStatus.APPROVED) {
      throw new BadRequestException('Only approved orders can start packing');
    }

    await this.prisma.dispatch.upsert({
      where: { orderId },
      update: { packedById: userId, packedAt: new Date() },
      create: { orderId, packedById: userId, packedAt: new Date() },
    });

    await this.ordersService.advanceStatus(orderId, OrderStatus.PACKING, userId);
    await this.whatsapp.notifyOrderEvent(orderId, 'PACKING_STARTED');
    return this.prisma.dispatch.findUnique({ where: { orderId } });
  }

  async markReadyForDispatch(orderId: string, userId: string) {
    const order = await this.getOrderOrThrow(orderId);
    if (order.status !== OrderStatus.PACKING) {
      throw new BadRequestException('Order must be in packing to mark ready for dispatch');
    }

    const dispatch = await this.prisma.dispatch.update({
      where: { orderId },
      data: { challanNumber: order.dispatch?.challanNumber ?? generateSequenceCode('DC') },
    });

    await this.ordersService.advanceStatus(orderId, OrderStatus.READY_FOR_DISPATCH, userId);
    await this.whatsapp.notifyOrderEvent(orderId, 'READY_FOR_DISPATCH');
    return dispatch;
  }

  async dispatchOrder(orderId: string, userId: string, dto: DispatchDetailsDto) {
    const order = await this.getOrderOrThrow(orderId);
    if (order.status !== OrderStatus.READY_FOR_DISPATCH) {
      throw new BadRequestException('Order must be ready for dispatch');
    }

    const dispatch = await this.prisma.dispatch.update({
      where: { orderId },
      data: {
        courier: dto.courier,
        transportName: dto.transportName,
        lrNumber: dto.lrNumber,
        vehicleNumber: dto.vehicleNumber,
        driverName: dto.driverName,
        trackingNumber: dto.trackingNumber,
        dispatchDate: new Date(),
      },
    });

    await this.inventory.fulfillReservedStock(orderId, userId);
    await this.ordersService.advanceStatus(orderId, OrderStatus.DISPATCHED, userId);
    await this.whatsapp.notifyOrderEvent(orderId, 'DISPATCHED');
    if (dto.trackingNumber) {
      await this.whatsapp.notifyOrderEvent(orderId, 'TRACKING_NUMBER');
    }
    return dispatch;
  }

  async markDelivered(orderId: string, userId: string) {
    const order = await this.getOrderOrThrow(orderId);
    if (order.status !== OrderStatus.DISPATCHED) {
      throw new BadRequestException('Order must be dispatched before it can be marked delivered');
    }
    const dispatch = await this.prisma.dispatch.update({
      where: { orderId },
      data: { deliveredAt: new Date() },
    });
    await this.ordersService.advanceStatus(orderId, OrderStatus.DELIVERED, userId);
    await this.whatsapp.notifyOrderEvent(orderId, 'DELIVERED');
    return dispatch;
  }

  async addDispatchPhoto(orderId: string, photoUrl: string) {
    const dispatch = await this.prisma.dispatch.findUnique({ where: { orderId } });
    if (!dispatch) throw new NotFoundException('Dispatch record not found');
    return this.prisma.dispatch.update({
      where: { orderId },
      data: { dispatchPhotos: { push: photoUrl } },
    });
  }

  async generateDocument(
    orderId: string,
    type: Extract<DocumentType, 'DELIVERY_CHALLAN' | 'PACKING_SLIP'>,
    uploadedById: string,
  ) {
    const order = await this.getOrderOrThrow(orderId);

    const buffer = await this.pdf.renderChallan({
      documentTitle: type === 'DELIVERY_CHALLAN' ? 'Delivery Challan' : 'Packing Slip',
      orderNumber: order.orderNumber,
      challanNumber: order.dispatch?.challanNumber ?? undefined,
      date: new Date(),
      customerName: order.customer.name,
      customerAddress: order.customer.shippingAddress ?? order.customer.billingAddress ?? undefined,
      customerPhone: order.customer.phone,
      transportName: order.dispatch?.transportName ?? undefined,
      vehicleNumber: order.dispatch?.vehicleNumber ?? undefined,
      driverName: order.dispatch?.driverName ?? undefined,
      trackingNumber: order.dispatch?.trackingNumber ?? undefined,
      items: order.items.map((i) => ({
        productName: i.product.name,
        sku: i.product.sku,
        quantity: i.quantity,
        unitPrice: i.unitPrice.toFixed(2),
        total: i.total.toFixed(2),
      })),
    });

    const fileName = `${type === 'DELIVERY_CHALLAN' ? 'challan' : 'packing-slip'}-${order.orderNumber}.pdf`;
    const url = await this.storage.save(buffer, fileName, 'application/pdf');

    return this.prisma.document.create({
      data: {
        type,
        url,
        fileName,
        relatedOrderId: orderId,
        uploadedById,
      },
    });
  }

  async findByOrder(orderId: string) {
    const dispatch = await this.prisma.dispatch.findUnique({
      where: { orderId },
      include: { packedBy: { select: { id: true, name: true } } },
    });
    if (!dispatch) throw new NotFoundException('Dispatch record not found');
    return dispatch;
  }
}
