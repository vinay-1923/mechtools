import { Injectable } from '@nestjs/common';
import { Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { OrdersService } from '../orders/orders.service';
import { CustomersService } from '../customers/customers.service';
import { AuthUser } from '../common/interfaces/auth-user.interface';

@Injectable()
export class SearchService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ordersService: OrdersService,
    private readonly customersService: CustomersService,
  ) {}

  async search(user: AuthUser, term: string) {
    if (!term || term.trim().length < 2) {
      return { customers: [], products: [], orders: [], salesExecutives: [] };
    }

    const [customers, orders] = await Promise.all([
      user.role === Role.CUSTOMER || user.role === Role.STORE_MANAGER
        ? []
        : this.prisma.customer.findMany({
            where: {
              ...this.customersService.scopeWhere(user),
              OR: [
                { name: { contains: term, mode: 'insensitive' } },
                { companyName: { contains: term, mode: 'insensitive' } },
                { phone: { contains: term, mode: 'insensitive' } },
                { customerCode: { contains: term, mode: 'insensitive' } },
              ],
            },
            take: 10,
          }),
      this.prisma.order.findMany({
        where: {
          ...this.ordersService.scopeWhere(user),
          OR: [
            { orderNumber: { contains: term, mode: 'insensitive' } },
            { dispatch: { trackingNumber: { contains: term, mode: 'insensitive' } } },
          ],
        },
        include: { customer: { select: { name: true } } },
        take: 10,
      }),
    ]);

    const products =
      user.role === Role.STORE_MANAGER ||
      ([Role.SUPER_ADMIN, Role.ADMIN, Role.SALES_EXECUTIVE] as Role[]).includes(user.role)
        ? await this.prisma.product.findMany({
            where: {
              OR: [
                { name: { contains: term, mode: 'insensitive' } },
                { sku: { contains: term, mode: 'insensitive' } },
                { barcode: { contains: term, mode: 'insensitive' } },
              ],
            },
            take: 10,
          })
        : [];

    const salesExecutives = ([Role.SUPER_ADMIN, Role.ADMIN] as Role[]).includes(user.role)
      ? await this.prisma.user.findMany({
          where: {
            role: Role.SALES_EXECUTIVE,
            OR: [
              { name: { contains: term, mode: 'insensitive' } },
              { email: { contains: term, mode: 'insensitive' } },
              { phone: { contains: term, mode: 'insensitive' } },
            ],
          },
          select: { id: true, name: true, email: true },
          take: 10,
        })
      : [];

    return { customers, products, orders, salesExecutives };
  }
}
