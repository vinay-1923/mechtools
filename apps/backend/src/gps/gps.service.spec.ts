import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { GpsService } from './gps.service';

describe('GpsService', () => {
  let prisma: any;
  let service: GpsService;

  beforeEach(() => {
    prisma = {
      dutyLog: { findFirst: jest.fn(), create: jest.fn(), update: jest.fn() },
      gpsPing: { findMany: jest.fn().mockResolvedValue([]), create: jest.fn() },
      customer: { findUnique: jest.fn() },
      visit: { findFirst: jest.fn(), findUnique: jest.fn(), create: jest.fn(), update: jest.fn() },
    };
    service = new GpsService(prisma);
  });

  describe('startDuty', () => {
    it('refuses to start a second duty while one is already open', async () => {
      prisma.dutyLog.findFirst.mockResolvedValue({ id: 'duty-1', endAt: null });
      await expect(service.startDuty('sales-1', { lat: 18.5, lng: 73.8 })).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(prisma.dutyLog.create).not.toHaveBeenCalled();
    });

    it('starts a duty when none is open', async () => {
      prisma.dutyLog.findFirst.mockResolvedValue(null);
      prisma.dutyLog.create.mockResolvedValue({ id: 'duty-1' });
      await service.startDuty('sales-1', { lat: 18.5, lng: 73.8 });
      expect(prisma.dutyLog.create).toHaveBeenCalled();
    });
  });

  describe('endDuty', () => {
    it('throws when there is no open duty to end', async () => {
      prisma.dutyLog.findFirst.mockResolvedValue(null);
      await expect(service.endDuty('sales-1', { lat: 18.5, lng: 73.8 })).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });

    it('computes a positive, plausible distance between start and end points', async () => {
      // Roughly Pune (18.5204, 73.8567) -> Mumbai (19.0760, 72.8777): ~120km straight-line.
      prisma.dutyLog.findFirst.mockResolvedValue({
        id: 'duty-1',
        startAt: new Date('2026-01-01T09:00:00Z'),
        startLat: 18.5204,
        startLng: 73.8567,
      });
      prisma.gpsPing.findMany.mockResolvedValue([]);
      prisma.dutyLog.update.mockImplementation(({ data }: any) => data);

      const result = await service.endDuty('sales-1', { lat: 19.076, lng: 72.8777 });

      expect(result.distanceMeters).toBeGreaterThan(100_000);
      expect(result.distanceMeters).toBeLessThan(140_000);
    });

    it('returns zero distance when start and end points are identical', async () => {
      prisma.dutyLog.findFirst.mockResolvedValue({
        id: 'duty-1',
        startAt: new Date(),
        startLat: 18.5,
        startLng: 73.8,
      });
      prisma.gpsPing.findMany.mockResolvedValue([]);
      prisma.dutyLog.update.mockImplementation(({ data }: any) => data);

      const result = await service.endDuty('sales-1', { lat: 18.5, lng: 73.8 });
      expect(result.distanceMeters).toBeCloseTo(0, 6);
    });
  });

  describe('checkIn', () => {
    it('refuses a check-in for a customer not assigned to this sales executive', async () => {
      prisma.customer.findUnique.mockResolvedValue({ id: 'cust-1', salesExecutiveId: 'sales-OTHER' });
      await expect(
        service.checkIn('sales-1', 'cust-1', { lat: 18.5, lng: 73.8 }),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('refuses to open a second visit while one is already open', async () => {
      prisma.customer.findUnique.mockResolvedValue({ id: 'cust-1', salesExecutiveId: 'sales-1' });
      prisma.visit.findFirst.mockResolvedValue({ id: 'visit-open' });
      await expect(
        service.checkIn('sales-1', 'cust-1', { lat: 18.5, lng: 73.8 }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('checks in successfully for an assigned customer with no open visit', async () => {
      prisma.customer.findUnique.mockResolvedValue({ id: 'cust-1', salesExecutiveId: 'sales-1' });
      prisma.visit.findFirst.mockResolvedValue(null);
      prisma.visit.create.mockResolvedValue({ id: 'visit-1' });
      await service.checkIn('sales-1', 'cust-1', { lat: 18.5, lng: 73.8 });
      expect(prisma.visit.create).toHaveBeenCalled();
    });
  });

  describe('checkOut', () => {
    it('refuses to check out someone else\'s visit', async () => {
      prisma.visit.findUnique.mockResolvedValue({ id: 'visit-1', salesExecutiveId: 'sales-OTHER', checkOutAt: null });
      await expect(
        service.checkOut('sales-1', 'visit-1', { lat: 18.5, lng: 73.8 }),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('refuses to check out a visit that is already closed', async () => {
      prisma.visit.findUnique.mockResolvedValue({
        id: 'visit-1',
        salesExecutiveId: 'sales-1',
        checkOutAt: new Date(),
      });
      await expect(
        service.checkOut('sales-1', 'visit-1', { lat: 18.5, lng: 73.8 }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('throws NotFoundException for a visit that does not exist', async () => {
      prisma.visit.findUnique.mockResolvedValue(null);
      await expect(
        service.checkOut('sales-1', 'missing', { lat: 18.5, lng: 73.8 }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });
});
