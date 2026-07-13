import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuthUser } from '../common/interfaces/auth-user.interface';
import { CreateCustomerDto } from './dto/create-customer.dto';
import { UpdateCustomerDto } from './dto/update-customer.dto';
import { TransferCustomerDto } from './dto/transfer-customer.dto';
import { PaginationDto, paginate } from '../common/dto/pagination.dto';
import { generateSequenceCode } from '../common/utils/code-generator.util';

@Injectable()
export class CustomersService {
  constructor(private readonly prisma: PrismaService) {}

  /** Row-level scope: Sales Executives only ever see customers assigned to them. */
  scopeWhere(user: AuthUser): Prisma.CustomerWhereInput {
    if (user.role === Role.SALES_EXECUTIVE) {
      return { salesExecutiveId: user.id };
    }
    return {};
  }

  private async assertOwnership(user: AuthUser, customerId: string) {
    const customer = await this.prisma.customer.findUnique({
      where: { id: customerId },
    });
    if (!customer) throw new NotFoundException('Customer not found');
    if (
      user.role === Role.SALES_EXECUTIVE &&
      customer.salesExecutiveId !== user.id
    ) {
      throw new ForbiddenException(
        'You can only access customers assigned to you',
      );
    }
    return customer;
  }

  async create(user: AuthUser, dto: CreateCustomerDto) {
    const salesExecutiveId =
      user.role === Role.SALES_EXECUTIVE
        ? user.id
        : dto.salesExecutiveId ?? user.id;

    return this.prisma.customer.create({
      data: {
        customerCode: generateSequenceCode('CUST'),
        name: dto.name,
        companyName: dto.companyName,
        phone: dto.phone,
        email: dto.email,
        billingAddress: dto.billingAddress,
        shippingAddress: dto.shippingAddress,
        city: dto.city,
        state: dto.state,
        pincode: dto.pincode,
        gstNumber: dto.gstNumber,
        salesExecutiveId,
        createdById: user.id,
      },
    });
  }

  async findAll(user: AuthUser, query: PaginationDto, salesExecutiveId?: string) {
    const where: Prisma.CustomerWhereInput = {
      ...this.scopeWhere(user),
      ...(salesExecutiveId && user.role !== Role.SALES_EXECUTIVE
        ? { salesExecutiveId }
        : {}),
      ...(query.search
        ? {
            OR: [
              { name: { contains: query.search, mode: 'insensitive' } },
              { companyName: { contains: query.search, mode: 'insensitive' } },
              { phone: { contains: query.search, mode: 'insensitive' } },
              { customerCode: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.customer.findMany({
        where,
        skip: query.skip,
        take: query.limit,
        orderBy: { createdAt: 'desc' },
        include: {
          salesExecutive: { select: { id: true, name: true } },
          _count: { select: { orders: true } },
        },
      }),
      this.prisma.customer.count({ where }),
    ]);
    return paginate(items, total, query.page, query.limit);
  }

  async findOne(user: AuthUser, id: string) {
    await this.assertOwnership(user, id);
    return this.prisma.customer.findUnique({
      where: { id },
      include: {
        salesExecutive: { select: { id: true, name: true, email: true } },
        createdBy: { select: { id: true, name: true } },
        documents: { orderBy: { createdAt: 'desc' } },
        _count: { select: { orders: true, visits: true } },
      },
    });
  }

  async update(user: AuthUser, id: string, dto: UpdateCustomerDto) {
    await this.assertOwnership(user, id);
    return this.prisma.customer.update({ where: { id }, data: dto });
  }

  /** Admin/Super Admin only — reassigns a customer to a different sales executive. */
  async transfer(user: AuthUser, id: string, dto: TransferCustomerDto) {
    const customer = await this.prisma.customer.findUnique({ where: { id } });
    if (!customer) throw new NotFoundException('Customer not found');

    const toUser = await this.prisma.user.findUnique({
      where: { id: dto.toUserId },
    });
    if (!toUser || toUser.role !== Role.SALES_EXECUTIVE || !toUser.isActive) {
      throw new NotFoundException('Target sales executive not found or inactive');
    }

    const [, transfer] = await this.prisma.$transaction([
      this.prisma.customer.update({
        where: { id },
        data: { salesExecutiveId: dto.toUserId },
      }),
      this.prisma.customerTransfer.create({
        data: {
          customerId: id,
          fromUserId: customer.salesExecutiveId,
          toUserId: dto.toUserId,
          initiatedById: user.id,
          reason: dto.reason,
        },
      }),
    ]);
    return transfer;
  }

  async history(user: AuthUser, id: string) {
    await this.assertOwnership(user, id);
    return this.prisma.customerTransfer.findMany({
      where: { customerId: id },
      include: {
        fromUser: { select: { id: true, name: true } },
        toUser: { select: { id: true, name: true } },
        initiatedBy: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }
}
