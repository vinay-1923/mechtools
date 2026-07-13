import { ForbiddenException } from '@nestjs/common';
import { Role } from '@prisma/client';
import { OrdersService } from './orders.service';
import { AuthUser } from '../common/interfaces/auth-user.interface';

describe('OrdersService', () => {
  let service: OrdersService;
  let prisma: any;
  let inventory: any;
  let whatsapp: any;

  const salesExecA: AuthUser = { id: 'sales-a', role: Role.SALES_EXECUTIVE, type: 'staff' };
  const customerUser: AuthUser = { id: 'cust-1', role: Role.CUSTOMER, type: 'customer' };
  const storeManager: AuthUser = { id: 'store-1', role: Role.STORE_MANAGER, type: 'staff' };

  beforeEach(() => {
    prisma = {
      customer: { findUnique: jest.fn(), findUniqueOrThrow: jest.fn() },
      product: { findMany: jest.fn() },
      order: { create: jest.fn(), findUnique: jest.fn(), findMany: jest.fn(), count: jest.fn(), update: jest.fn() },
    };
    inventory = { reserveStockForOrder: jest.fn(), releaseReservedStock: jest.fn() };
    whatsapp = { notifyOrderEvent: jest.fn() };
    service = new OrdersService(prisma, inventory, whatsapp);
  });

  describe('scopeWhere', () => {
    it('scopes store managers to post-approval statuses only', () => {
      const where = service.scopeWhere(storeManager) as any;
      expect(where.status.in).not.toContain('PENDING_APPROVAL');
      expect(where.status.in).toContain('APPROVED');
    });

    it('scopes customers to their own orders', () => {
      expect(service.scopeWhere(customerUser)).toEqual({ customerId: 'cust-1' });
    });
  });

  describe('create', () => {
    it('rejects a sales executive creating an order for a customer they do not own', async () => {
      prisma.customer.findUnique.mockResolvedValue({ id: 'cust-2', salesExecutiveId: 'sales-b' });
      await expect(
        service.create(salesExecA, { customerId: 'cust-2', items: [{ productId: 'p1', quantity: 1 }] }),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });
  });
});
