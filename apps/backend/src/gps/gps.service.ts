import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { GeoPointDto } from './dto/gps.dto';
import { PaginationDto, paginate } from '../common/dto/pagination.dto';

/** Haversine distance between two lat/lng points, in meters. */
function distanceMeters(a: GeoPointDto, b: GeoPointDto): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.sin(dLng / 2) ** 2 * Math.cos(lat1) * Math.cos(lat2);
  return 2 * R * Math.asin(Math.sqrt(h));
}

@Injectable()
export class GpsService {
  constructor(private readonly prisma: PrismaService) {}

  // -- Duty -----------------------------------------------------------------

  async startDuty(salesExecutiveId: string, point: GeoPointDto) {
    const open = await this.prisma.dutyLog.findFirst({
      where: { salesExecutiveId, endAt: null },
    });
    if (open) {
      throw new BadRequestException('You already have an open duty. End it before starting a new one.');
    }
    return this.prisma.dutyLog.create({
      data: {
        salesExecutiveId,
        startAt: new Date(),
        startLat: point.lat,
        startLng: point.lng,
      },
    });
  }

  async endDuty(salesExecutiveId: string, point: GeoPointDto) {
    const open = await this.prisma.dutyLog.findFirst({
      where: { salesExecutiveId, endAt: null },
      orderBy: { startAt: 'desc' },
    });
    if (!open) {
      throw new BadRequestException('No open duty found');
    }

    const pings = await this.prisma.gpsPing.findMany({
      where: { salesExecutiveId, recordedAt: { gte: open.startAt } },
      orderBy: { recordedAt: 'asc' },
    });

    const track = [
      { lat: open.startLat, lng: open.startLng },
      ...pings.map((p) => ({ lat: p.lat, lng: p.lng })),
      point,
    ];
    let distance = 0;
    for (let i = 1; i < track.length; i++) {
      distance += distanceMeters(track[i - 1], track[i]);
    }

    return this.prisma.dutyLog.update({
      where: { id: open.id },
      data: {
        endAt: new Date(),
        endLat: point.lat,
        endLng: point.lng,
        distanceMeters: distance,
      },
    });
  }

  async dutyHistory(salesExecutiveId: string, query: PaginationDto) {
    const where = { salesExecutiveId };
    const [items, total] = await Promise.all([
      this.prisma.dutyLog.findMany({
        where,
        skip: query.skip,
        take: query.limit,
        orderBy: { startAt: 'desc' },
      }),
      this.prisma.dutyLog.count({ where }),
    ]);
    return paginate(items, total, query.page, query.limit);
  }

  // -- Live ping trail --------------------------------------------------------

  async recordPing(salesExecutiveId: string, point: GeoPointDto) {
    return this.prisma.gpsPing.create({
      data: { salesExecutiveId, lat: point.lat, lng: point.lng },
    });
  }

  /** Admin dashboard: most recent ping for every sales executive currently on duty. */
  async liveLocations() {
    const onDuty = await this.prisma.dutyLog.findMany({
      where: { endAt: null },
      include: { salesExecutive: { select: { id: true, name: true } } },
    });

    const locations = await Promise.all(
      onDuty.map(async (duty) => {
        const lastPing = await this.prisma.gpsPing.findFirst({
          where: { salesExecutiveId: duty.salesExecutiveId },
          orderBy: { recordedAt: 'desc' },
        });
        return {
          salesExecutive: duty.salesExecutive,
          dutyStartedAt: duty.startAt,
          lat: lastPing?.lat ?? duty.startLat,
          lng: lastPing?.lng ?? duty.startLng,
          lastUpdatedAt: lastPing?.recordedAt ?? duty.startAt,
        };
      }),
    );
    return locations;
  }

  // -- Customer visits ---------------------------------------------------------

  async checkIn(salesExecutiveId: string, customerId: string, point: GeoPointDto, notes?: string) {
    const customer = await this.prisma.customer.findUnique({ where: { id: customerId } });
    if (!customer) throw new NotFoundException('Customer not found');
    if (customer.salesExecutiveId !== salesExecutiveId) {
      throw new ForbiddenException('You can only visit customers assigned to you');
    }
    const openVisit = await this.prisma.visit.findFirst({
      where: { salesExecutiveId, checkOutAt: null },
    });
    if (openVisit) {
      throw new BadRequestException('Check out of your current visit before starting a new one');
    }
    return this.prisma.visit.create({
      data: {
        salesExecutiveId,
        customerId,
        checkInAt: new Date(),
        checkInLat: point.lat,
        checkInLng: point.lng,
        notes,
      },
    });
  }

  async checkOut(salesExecutiveId: string, visitId: string, point: GeoPointDto, notes?: string) {
    const visit = await this.prisma.visit.findUnique({ where: { id: visitId } });
    if (!visit) throw new NotFoundException('Visit not found');
    if (visit.salesExecutiveId !== salesExecutiveId) {
      throw new ForbiddenException('You can only check out of your own visits');
    }
    if (visit.checkOutAt) {
      throw new BadRequestException('This visit is already checked out');
    }
    return this.prisma.visit.update({
      where: { id: visitId },
      data: {
        checkOutAt: new Date(),
        checkOutLat: point.lat,
        checkOutLng: point.lng,
        notes: notes ?? visit.notes,
      },
    });
  }

  async visitHistory(salesExecutiveId: string | undefined, query: PaginationDto, customerId?: string) {
    const where = {
      ...(salesExecutiveId ? { salesExecutiveId } : {}),
      ...(customerId ? { customerId } : {}),
    };
    const [items, total] = await Promise.all([
      this.prisma.visit.findMany({
        where,
        skip: query.skip,
        take: query.limit,
        orderBy: { checkInAt: 'desc' },
        include: {
          customer: { select: { id: true, name: true, companyName: true } },
          salesExecutive: { select: { id: true, name: true } },
          documents: true,
        },
      }),
      this.prisma.visit.count({ where }),
    ]);
    return paginate(items, total, query.page, query.limit);
  }
}
