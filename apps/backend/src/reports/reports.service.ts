import { Injectable } from '@nestjs/common';
import { OrderStatus, Prisma } from '@prisma/client';
import * as ExcelJS from 'exceljs';
import { PrismaService } from '../prisma/prisma.service';
import { OrdersService } from '../orders/orders.service';
import { PdfService } from '../documents/pdf.service';
import { AuthUser } from '../common/interfaces/auth-user.interface';

@Injectable()
export class ReportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ordersService: OrdersService,
    private readonly pdf: PdfService,
  ) {}

  /** Powers the "Pending Orders" landing dashboard: counts + breakdowns, scoped by role. */
  async dashboard(user: AuthUser) {
    const scope = this.ordersService.scopeWhere(user);

    const [pendingApproval, delayed, readyForDispatch, byCustomer, byExecutive, byProduct] =
      await Promise.all([
        this.prisma.order.count({ where: { ...scope, status: OrderStatus.PENDING_APPROVAL } }),
        this.prisma.order.count({ where: { ...scope, status: OrderStatus.DELAYED } }),
        this.prisma.order.count({ where: { ...scope, status: OrderStatus.READY_FOR_DISPATCH } }),
        this.pendingGroupedBy('customerId', scope),
        this.pendingGroupedBy('salesExecutiveId', scope),
        this.pendingByProduct(scope),
      ]);

    return {
      counts: { pendingApproval, delayed, readyForDispatch },
      pendingByCustomer: await this.resolveNames(byCustomer, 'customer'),
      pendingBySalesExecutive: await this.resolveNames(byExecutive, 'user'),
      pendingByProduct: byProduct,
    };
  }

  private async pendingGroupedBy(field: 'customerId' | 'salesExecutiveId', scope: Prisma.OrderWhereInput) {
    const groups = await this.prisma.order.groupBy({
      by: [field],
      where: { ...scope, status: { in: [OrderStatus.PENDING_APPROVAL, OrderStatus.DELAYED] } },
      _count: { _all: true },
    });
    return groups
      .filter((g) => g[field])
      .map((g) => ({ id: g[field] as string, count: g._count._all }))
      .sort((a, b) => b.count - a.count);
  }

  private async pendingByProduct(scope: Prisma.OrderWhereInput) {
    const items = await this.prisma.orderItem.groupBy({
      by: ['productId'],
      where: {
        order: { ...scope, status: { in: [OrderStatus.PENDING_APPROVAL, OrderStatus.DELAYED] } },
      },
      _sum: { quantity: true },
    });
    const products = await this.prisma.product.findMany({
      where: { id: { in: items.map((i) => i.productId) } },
      select: { id: true, name: true, sku: true },
    });
    const productMap = new Map(products.map((p) => [p.id, p]));
    return items
      .map((i) => ({ product: productMap.get(i.productId), pendingQuantity: i._sum.quantity ?? 0 }))
      .sort((a, b) => b.pendingQuantity - a.pendingQuantity);
  }

  private async resolveNames(rows: { id: string; count: number }[], type: 'customer' | 'user') {
    if (rows.length === 0) return [];
    const records =
      type === 'customer'
        ? await this.prisma.customer.findMany({
            where: { id: { in: rows.map((r) => r.id) } },
            select: { id: true, name: true, companyName: true },
          })
        : await this.prisma.user.findMany({
            where: { id: { in: rows.map((r) => r.id) } },
            select: { id: true, name: true },
          });
    const map = new Map(records.map((r) => [r.id, r]));
    return rows.map((r) => ({ ...r, entity: map.get(r.id) }));
  }

  // -- Named reports ----------------------------------------------------------

  async dispatchReport(from?: Date, to?: Date) {
    return this.prisma.dispatch.findMany({
      where: {
        dispatchDate: { gte: from, lte: to },
      },
      include: {
        order: { select: { orderNumber: true, customer: { select: { name: true } } } },
        packedBy: { select: { name: true } },
      },
      orderBy: { dispatchDate: 'desc' },
    });
  }

  async salesExecutiveReport(from?: Date, to?: Date) {
    const groups = await this.prisma.order.groupBy({
      by: ['salesExecutiveId'],
      where: { createdAt: { gte: from, lte: to }, salesExecutiveId: { not: null } },
      _count: { _all: true },
      _sum: { subtotal: true },
    });
    const users = await this.prisma.user.findMany({
      where: { id: { in: groups.map((g) => g.salesExecutiveId as string) } },
      select: { id: true, name: true, email: true },
    });
    const map = new Map(users.map((u) => [u.id, u]));
    return groups.map((g) => ({
      salesExecutive: map.get(g.salesExecutiveId as string),
      orderCount: g._count._all,
      totalValue: g._sum.subtotal,
    }));
  }

  async customerReport(customerId?: string) {
    const where = customerId ? { id: customerId } : {};
    const customers = await this.prisma.customer.findMany({
      where,
      include: {
        _count: { select: { orders: true, visits: true } },
        orders: { select: { subtotal: true, status: true } },
      },
    });
    return customers.map((c) => ({
      id: c.id,
      name: c.name,
      companyName: c.companyName,
      totalOrders: c._count.orders,
      totalVisits: c._count.visits,
      totalOrderValue: c.orders.reduce((sum, o) => sum + Number(o.subtotal), 0),
    }));
  }

  async inventoryReport() {
    const stockItems = await this.prisma.stockItem.findMany({
      include: { product: true, warehouse: true },
    });
    return stockItems.map((s) => ({
      product: s.product.name,
      sku: s.product.sku,
      warehouse: s.warehouse.name,
      currentStock: s.currentStock,
      reservedStock: s.reservedStock,
      availableStock: s.currentStock - s.reservedStock,
      lowStock: s.currentStock - s.reservedStock <= s.lowStockThreshold,
    }));
  }

  async periodReport(from: Date, to: Date) {
    const [ordersCreated, ordersDelivered, revenue] = await Promise.all([
      this.prisma.order.count({ where: { createdAt: { gte: from, lte: to } } }),
      this.prisma.order.count({
        where: { status: OrderStatus.DELIVERED, dispatch: { deliveredAt: { gte: from, lte: to } } },
      }),
      this.prisma.order.aggregate({
        where: { createdAt: { gte: from, lte: to }, status: { not: OrderStatus.CANCELLED } },
        _sum: { subtotal: true },
      }),
    ]);
    return {
      from,
      to,
      ordersCreated,
      ordersDelivered,
      totalOrderValue: revenue._sum.subtotal ?? 0,
    };
  }

  // -- Export -------------------------------------------------------------------

  async exportOrdersExcel(user: AuthUser, status?: OrderStatus): Promise<Buffer> {
    const scope = this.ordersService.scopeWhere(user);
    const orders = await this.prisma.order.findMany({
      where: { ...scope, ...(status ? { status } : {}) },
      include: { customer: true, salesExecutive: true, dispatch: true },
      orderBy: { createdAt: 'desc' },
    });

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Orders');
    sheet.columns = [
      { header: 'Order Number', key: 'orderNumber', width: 20 },
      { header: 'Customer', key: 'customer', width: 25 },
      { header: 'Sales Executive', key: 'salesExecutive', width: 20 },
      { header: 'Status', key: 'status', width: 18 },
      { header: 'Subtotal', key: 'subtotal', width: 15 },
      { header: 'Created At', key: 'createdAt', width: 20 },
      { header: 'Expected Dispatch', key: 'expectedDispatchDate', width: 20 },
      { header: 'Tracking Number', key: 'trackingNumber', width: 20 },
    ];
    for (const order of orders) {
      sheet.addRow({
        orderNumber: order.orderNumber,
        customer: order.customer.name,
        salesExecutive: order.salesExecutive?.name ?? '-',
        status: order.status,
        subtotal: Number(order.subtotal),
        createdAt: order.createdAt.toISOString(),
        expectedDispatchDate: order.expectedDispatchDate?.toISOString() ?? '-',
        trackingNumber: order.dispatch?.trackingNumber ?? '-',
      });
    }
    sheet.getRow(1).font = { bold: true };

    return Buffer.from(await workbook.xlsx.writeBuffer());
  }

  async exportOrdersPdf(user: AuthUser, status?: OrderStatus): Promise<Buffer> {
    const scope = this.ordersService.scopeWhere(user);
    const orders = await this.prisma.order.findMany({
      where: { ...scope, ...(status ? { status } : {}) },
      include: { customer: true, salesExecutive: true, dispatch: true },
      orderBy: { createdAt: 'desc' },
      take: 500, // keep a single PDF export bounded; use the Excel export for full history
    });

    return this.pdf.renderTable(
      'Orders Report',
      [
        { header: 'Order Number', width: 110 },
        { header: 'Customer', width: 140 },
        { header: 'Sales Executive', width: 110 },
        { header: 'Status', width: 100 },
        { header: 'Subtotal', width: 80 },
        { header: 'Created At', width: 110 },
        { header: 'Tracking Number', width: 110 },
      ],
      orders.map((o) => [
        o.orderNumber,
        o.customer.name,
        o.salesExecutive?.name ?? '-',
        o.status,
        Number(o.subtotal).toFixed(2),
        o.createdAt.toLocaleDateString(),
        o.dispatch?.trackingNumber ?? '-',
      ]),
    );
  }
}
