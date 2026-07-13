import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Role } from '@prisma/client';
import { CustomersService } from './customers.service';
import { AuthUser } from '../common/interfaces/auth-user.interface';

describe('CustomersService', () => {
  let service: CustomersService;
  let prisma: any;

  const salesExecA: AuthUser = { id: 'sales-a', role: Role.SALES_EXECUTIVE, type: 'staff' };
  const salesExecB: AuthUser = { id: 'sales-b', role: Role.SALES_EXECUTIVE, type: 'staff' };
  const admin: AuthUser = { id: 'admin-1', role: Role.ADMIN, type: 'staff' };

  const customerOwnedByA = {
    id: 'cust-1',
    salesExecutiveId: 'sales-a',
    name: 'Acme Fabricators',
  };

  beforeEach(() => {
    prisma = {
      customer: {
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
    };
    service = new CustomersService(prisma);
  });

  describe('scopeWhere', () => {
    it('restricts sales executives to their own assigned customers', () => {
      expect(service.scopeWhere(salesExecA)).toEqual({ salesExecutiveId: 'sales-a' });
    });

    it('does not restrict admins', () => {
      expect(service.scopeWhere(admin)).toEqual({});
    });
  });

  describe('findOne', () => {
    it('allows a sales executive to view their own assigned customer', async () => {
      prisma.customer.findUnique.mockResolvedValue(customerOwnedByA);
      await expect(service.findOne(salesExecA, 'cust-1')).resolves.toBeDefined();
    });

    it('forbids a sales executive from viewing another executive\'s customer', async () => {
      prisma.customer.findUnique.mockResolvedValue(customerOwnedByA);
      await expect(service.findOne(salesExecB, 'cust-1')).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('throws NotFoundException for a missing customer', async () => {
      prisma.customer.findUnique.mockResolvedValue(null);
      await expect(service.findOne(admin, 'missing')).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('create', () => {
    it('always assigns a sales-executive-created customer to themselves, ignoring any spoofed salesExecutiveId', async () => {
      prisma.customer.create.mockImplementation(({ data }: any) => data);
      const result = await service.create(salesExecA, {
        name: 'New Co',
        phone: '+919999999999',
        salesExecutiveId: 'sales-b', // attempted spoof
      } as any);
      expect(result.salesExecutiveId).toBe('sales-a');
    });

    it('lets an admin assign a customer to a chosen sales executive', async () => {
      prisma.customer.create.mockImplementation(({ data }: any) => data);
      const result = await service.create(admin, {
        name: 'New Co',
        phone: '+919999999999',
        salesExecutiveId: 'sales-b',
      } as any);
      expect(result.salesExecutiveId).toBe('sales-b');
    });
  });
});
