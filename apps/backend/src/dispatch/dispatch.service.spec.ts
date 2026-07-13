import { BadRequestException } from '@nestjs/common';
import { OrderStatus } from '@prisma/client';
import { DispatchService } from './dispatch.service';

function order(status: OrderStatus, overrides: Record<string, unknown> = {}) {
  return {
    id: 'order-1',
    status,
    items: [],
    customer: { name: 'Acme', phone: '+911234567890' },
    dispatch: { challanNumber: null, trackingNumber: null },
    orderNumber: 'ORD-1',
    ...overrides,
  };
}

describe('DispatchService — workflow guards', () => {
  let prisma: any;
  let ordersService: any;
  let inventory: any;
  let whatsapp: any;
  let service: DispatchService;

  beforeEach(() => {
    prisma = {
      order: { findUnique: jest.fn() },
      dispatch: {
        upsert: jest.fn(),
        update: jest.fn().mockResolvedValue({}),
        findUnique: jest.fn().mockResolvedValue({}),
      },
    };
    ordersService = { advanceStatus: jest.fn() };
    inventory = { fulfillReservedStock: jest.fn() };
    whatsapp = { notifyOrderEvent: jest.fn() };
    service = new DispatchService(
      prisma,
      ordersService,
      inventory,
      whatsapp,
      {} as any, // storage — unused by these methods
      {} as any, // pdf — unused by these methods
    );
  });

  describe('startPacking', () => {
    it('rejects an order that has not been approved yet', async () => {
      prisma.order.findUnique.mockResolvedValue(order(OrderStatus.PENDING_APPROVAL));
      await expect(service.startPacking('order-1', 'user-1')).rejects.toBeInstanceOf(BadRequestException);
      expect(ordersService.advanceStatus).not.toHaveBeenCalled();
    });

    it('moves an approved order into packing', async () => {
      prisma.order.findUnique.mockResolvedValue(order(OrderStatus.APPROVED));
      await service.startPacking('order-1', 'user-1');
      expect(ordersService.advanceStatus).toHaveBeenCalledWith('order-1', OrderStatus.PACKING, 'user-1');
      expect(whatsapp.notifyOrderEvent).toHaveBeenCalledWith('order-1', 'PACKING_STARTED');
    });
  });

  describe('markReadyForDispatch', () => {
    it('rejects an order that is not currently being packed', async () => {
      prisma.order.findUnique.mockResolvedValue(order(OrderStatus.APPROVED));
      await expect(service.markReadyForDispatch('order-1', 'user-1')).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });

    it('advances a packed order to ready-for-dispatch', async () => {
      prisma.order.findUnique.mockResolvedValue(order(OrderStatus.PACKING));
      await service.markReadyForDispatch('order-1', 'user-1');
      expect(ordersService.advanceStatus).toHaveBeenCalledWith(
        'order-1',
        OrderStatus.READY_FOR_DISPATCH,
        'user-1',
      );
    });
  });

  describe('dispatchOrder', () => {
    const dto = {
      transportName: 'Fast Freight',
      vehicleNumber: 'MH12AB1234',
      driverName: 'Suresh',
      trackingNumber: 'TRK123',
    };

    it('rejects an order that is not ready for dispatch', async () => {
      prisma.order.findUnique.mockResolvedValue(order(OrderStatus.PACKING));
      await expect(service.dispatchOrder('order-1', 'user-1', dto as any)).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(inventory.fulfillReservedStock).not.toHaveBeenCalled();
    });

    it('fulfills reserved stock and sends both dispatch + tracking notifications', async () => {
      prisma.order.findUnique.mockResolvedValue(order(OrderStatus.READY_FOR_DISPATCH));
      await service.dispatchOrder('order-1', 'user-1', dto as any);
      expect(inventory.fulfillReservedStock).toHaveBeenCalledWith('order-1', 'user-1');
      expect(whatsapp.notifyOrderEvent).toHaveBeenCalledWith('order-1', 'DISPATCHED');
      expect(whatsapp.notifyOrderEvent).toHaveBeenCalledWith('order-1', 'TRACKING_NUMBER');
    });

    it('skips the tracking-number notification when none was provided', async () => {
      prisma.order.findUnique.mockResolvedValue(order(OrderStatus.READY_FOR_DISPATCH));
      await service.dispatchOrder('order-1', 'user-1', { ...dto, trackingNumber: undefined } as any);
      expect(whatsapp.notifyOrderEvent).toHaveBeenCalledWith('order-1', 'DISPATCHED');
      expect(whatsapp.notifyOrderEvent).not.toHaveBeenCalledWith('order-1', 'TRACKING_NUMBER');
    });
  });

  describe('markDelivered', () => {
    it('rejects an order that has not been dispatched', async () => {
      prisma.order.findUnique.mockResolvedValue(order(OrderStatus.READY_FOR_DISPATCH));
      await expect(service.markDelivered('order-1', 'user-1')).rejects.toBeInstanceOf(BadRequestException);
    });

    it('marks a dispatched order delivered', async () => {
      prisma.order.findUnique.mockResolvedValue(order(OrderStatus.DISPATCHED));
      await service.markDelivered('order-1', 'user-1');
      expect(ordersService.advanceStatus).toHaveBeenCalledWith('order-1', OrderStatus.DELIVERED, 'user-1');
      expect(whatsapp.notifyOrderEvent).toHaveBeenCalledWith('order-1', 'DELIVERED');
    });
  });
});
