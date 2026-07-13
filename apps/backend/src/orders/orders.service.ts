import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { OrderSource, OrderStatus, Prisma, Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { InventoryService } from '../inventory/inventory.service';
import { WhatsappService } from '../whatsapp/whatsapp.service';
import { AuthUser } from '../common/interfaces/auth-user.interface';
import { CreateOrderDto } from './dto/create-order.dto';
import {
  ApproveOrderDto,
  CancelOrderDto,
  DelayOrderDto,
  RejectOrderDto,
} from './dto/order-actions.dto';
import { PaginationDto, paginate } from '../common/dto/pagination.dto';
import { generateSequenceCode } from '../common/utils/code-generator.util';

const ORDER_INCLUDE = {
  customer: { select: { id: true, name: true, companyName: true, phone: true } },
  salesExecutive: { select: { id: true, name: true } },
  items: { include: { product: { select: { id: true, name: true, sku: true } } } },
  dispatch: true,
} satisfies Prisma.OrderInclude;

/** Store Managers only ever see orders that have cleared approval. */
const STORE_MANAGER_VISIBLE_STATUSES: OrderStatus[] = [
  OrderStatus.APPROVED,
  OrderStatus.PACKING,
  OrderStatus.READY_FOR_DISPATCH,
  OrderStatus.DISPATCHED,
  OrderStatus.DELIVERED,
  OrderStatus.DELAYED,
];

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly inventory: InventoryService,
    private readonly whatsapp: WhatsappService,
  ) {}

  scopeWhere(user: AuthUser): Prisma.OrderWhereInput {
    switch (user.role) {
      case Role.SALES_EXECUTIVE:
        return { salesExecutiveId: user.id };
      case Role.CUSTOMER:
        return { customerId: user.id };
      case Role.STORE_MANAGER:
        return { status: { in: STORE_MANAGER_VISIBLE_STATUSES } };
      default:
        return {};
    }
  }

  private async assertVisible(user: AuthUser, order: { salesExecutiveId: string | null; customerId: string; status: OrderStatus }) {
    if (user.role === Role.SALES_EXECUTIVE && order.salesExecutiveId !== user.id) {
      throw new ForbiddenException('You can only access orders for your assigned customers');
    }
    if (user.role === Role.CUSTOMER && order.customerId !== user.id) {
      throw new ForbiddenException('You can only access your own orders');
    }
    if (
      user.role === Role.STORE_MANAGER &&
      !STORE_MANAGER_VISIBLE_STATUSES.includes(order.status)
    ) {
      throw new ForbiddenException('This order has not been approved yet');
    }
  }

  // -- Create / repeat --------------------------------------------------------

  async create(user: AuthUser, dto: CreateOrderDto) {
    let customerId: string;
    let salesExecutiveId: string | null;
    let source: OrderSource;

    if (user.role === Role.CUSTOMER) {
      const customer = await this.prisma.customer.findUniqueOrThrow({
        where: { id: user.id },
      });
      customerId = customer.id;
      salesExecutiveId = customer.salesExecutiveId;
      source = OrderSource.CUSTOMER;
    } else if (user.role === Role.SALES_EXECUTIVE) {
      if (!dto.customerId) {
        throw new BadRequestException('customerId is required');
      }
      const customer = await this.prisma.customer.findUnique({
        where: { id: dto.customerId },
      });
      if (!customer) throw new NotFoundException('Customer not found');
      if (customer.salesExecutiveId !== user.id) {
        throw new ForbiddenException('You can only order for customers assigned to you');
      }
      customerId = customer.id;
      salesExecutiveId = user.id;
      source = OrderSource.SALES_EXECUTIVE;
    } else {
      throw new ForbiddenException('Only customers or sales executives can create orders');
    }

    return this.createWithLines(user, customerId, salesExecutiveId, source, dto.items, dto.remarks);
  }

  async repeat(user: AuthUser, orderId: string) {
    const original = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { items: true },
    });
    if (!original) throw new NotFoundException('Order not found');
    await this.assertVisible(user, original);

    const items = original.items.map((i) => ({ productId: i.productId, quantity: i.quantity }));
    return this.createWithLines(
      user,
      original.customerId,
      original.salesExecutiveId,
      original.source,
      items,
      `Repeat of order ${original.orderNumber}`,
    );
  }

  private async createWithLines(
    user: AuthUser,
    customerId: string,
    salesExecutiveId: string | null,
    source: OrderSource,
    items: { productId: string; quantity: number }[],
    remarks?: string,
  ) {
    const products = await this.prisma.product.findMany({
      where: { id: { in: items.map((i) => i.productId) }, isActive: true },
    });
    if (products.length !== items.length) {
      throw new BadRequestException('One or more products are invalid or inactive');
    }
    const productMap = new Map(products.map((p) => [p.id, p]));

    let subtotal = new Prisma.Decimal(0);
    const orderItems = items.map((line) => {
      const product = productMap.get(line.productId)!;
      const total = product.unitPrice.mul(line.quantity);
      subtotal = subtotal.add(total);
      return {
        productId: product.id,
        quantity: line.quantity,
        unitPrice: product.unitPrice,
        total,
      };
    });

    const order = await this.prisma.order.create({
      data: {
        orderNumber: generateSequenceCode('ORD'),
        customerId,
        salesExecutiveId,
        createdById: user.id,
        source,
        remarks,
        subtotal,
        items: { create: orderItems },
        statusHistory: {
          create: { status: OrderStatus.PENDING_APPROVAL, changedById: user.type === 'staff' ? user.id : salesExecutiveId! },
        },
      },
      include: ORDER_INCLUDE,
    });

    await this.whatsapp.notifyOrderEvent(order.id, 'ORDER_RECEIVED');
    return order;
  }

  // -- Reads --------------------------------------------------------------

  async findAll(
    user: AuthUser,
    query: PaginationDto,
    filters: { status?: OrderStatus; customerId?: string; salesExecutiveId?: string },
  ) {
    const where: Prisma.OrderWhereInput = {
      ...this.scopeWhere(user),
      ...(filters.status ? { status: filters.status } : {}),
      ...(filters.customerId && user.role !== Role.CUSTOMER ? { customerId: filters.customerId } : {}),
      ...(filters.salesExecutiveId &&
      ([Role.SUPER_ADMIN, Role.ADMIN] as Role[]).includes(user.role)
        ? { salesExecutiveId: filters.salesExecutiveId }
        : {}),
      ...(query.search
        ? {
            OR: [
              { orderNumber: { contains: query.search, mode: 'insensitive' } },
              { dispatch: { trackingNumber: { contains: query.search, mode: 'insensitive' } } },
              { customer: { name: { contains: query.search, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.order.findMany({
        where,
        skip: query.skip,
        take: query.limit,
        orderBy: [{ dispatchPriority: 'desc' }, { createdAt: 'desc' }],
        include: ORDER_INCLUDE,
      }),
      this.prisma.order.count({ where }),
    ]);
    return paginate(items, total, query.page, query.limit);
  }

  async findOne(user: AuthUser, id: string) {
    const order = await this.prisma.order.findUnique({
      where: { id },
      include: { ...ORDER_INCLUDE, statusHistory: { orderBy: { createdAt: 'asc' } }, documents: true },
    });
    if (!order) throw new NotFoundException('Order not found');
    await this.assertVisible(user, order);
    return order;
  }

  // -- Workflow transitions -------------------------------------------------

  private async transition(
    orderId: string,
    to: OrderStatus,
    changedById: string,
    note?: string,
    extra: Prisma.OrderUncheckedUpdateInput = {},
  ) {
    return this.prisma.order.update({
      where: { id: orderId },
      data: {
        status: to,
        ...extra,
        statusHistory: { create: { status: to, changedById, note } },
      },
      include: ORDER_INCLUDE,
    });
  }

  async approve(user: AuthUser, id: string, dto: ApproveOrderDto) {
    const order = await this.getOrThrow(id);
    if (order.status !== OrderStatus.PENDING_APPROVAL) {
      throw new BadRequestException('Only pending orders can be approved');
    }

    await this.inventory.reserveStockForOrder(
      id,
      order.items.map((i) => ({ productId: i.productId, quantity: i.quantity })),
      user.id,
    );

    const updated = await this.transition(id, OrderStatus.APPROVED, user.id, undefined, {
      approvedById: user.id,
      approvedAt: new Date(),
      expectedDispatchDate: dto.expectedDispatchDate ? new Date(dto.expectedDispatchDate) : undefined,
    });
    await this.whatsapp.notifyOrderEvent(id, 'ORDER_APPROVED');
    return updated;
  }

  async reject(user: AuthUser, id: string, dto: RejectOrderDto) {
    const order = await this.getOrThrow(id);
    if (order.status !== OrderStatus.PENDING_APPROVAL) {
      throw new BadRequestException('Only pending orders can be rejected');
    }
    return this.transition(id, OrderStatus.CANCELLED, user.id, dto.reason, {
      rejectedReason: dto.reason,
    });
  }

  async cancel(user: AuthUser, id: string, dto: CancelOrderDto) {
    const order = await this.getOrThrow(id);
    if (
      ([OrderStatus.DISPATCHED, OrderStatus.DELIVERED, OrderStatus.CANCELLED] as OrderStatus[]).includes(
        order.status,
      )
    ) {
      throw new BadRequestException(`Cannot cancel an order that is already ${order.status}`);
    }
    if (order.status !== OrderStatus.PENDING_APPROVAL) {
      await this.inventory.releaseReservedStock(id, user.id);
    }
    return this.transition(id, OrderStatus.CANCELLED, user.id, dto.reason);
  }

  async delay(user: AuthUser, id: string, dto: DelayOrderDto) {
    await this.getOrThrow(id);
    return this.transition(id, OrderStatus.DELAYED, user.id, dto.delayReason, {
      delayReason: dto.delayReason,
      expectedDispatchDate: dto.newExpectedDispatchDate
        ? new Date(dto.newExpectedDispatchDate)
        : undefined,
    });
  }

  async setPriority(id: string, priority: number) {
    await this.getOrThrow(id);
    return this.prisma.order.update({
      where: { id },
      data: { dispatchPriority: priority },
    });
  }

  /** Used internally by DispatchService as packing/dispatch/delivery advance the order. */
  async advanceStatus(id: string, to: OrderStatus, changedById: string, note?: string) {
    return this.transition(id, to, changedById, note);
  }

  private async getOrThrow(id: string) {
    const order = await this.prisma.order.findUnique({
      where: { id },
      include: { items: true },
    });
    if (!order) throw new NotFoundException('Order not found');
    return order;
  }
}
