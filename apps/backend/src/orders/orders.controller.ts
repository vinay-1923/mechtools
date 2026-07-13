import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { OrdersService } from './orders.service';
import { CreateOrderDto } from './dto/create-order.dto';
import {
  ApproveOrderDto,
  CancelOrderDto,
  DelayOrderDto,
  RejectOrderDto,
} from './dto/order-actions.dto';
import { ListOrdersDto } from './dto/list-orders.dto';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AuthUser } from '../common/interfaces/auth-user.interface';
import { Audit } from '../common/decorators/audit.decorator';

@ApiTags('orders')
@ApiBearerAuth()
@Controller({ path: 'orders', version: '1' })
@Roles(Role.SUPER_ADMIN, Role.ADMIN, Role.SALES_EXECUTIVE, Role.STORE_MANAGER, Role.CUSTOMER)
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Post()
  @Roles(Role.SALES_EXECUTIVE, Role.CUSTOMER)
  @Audit('ORDER_CREATED', 'Order')
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateOrderDto) {
    return this.ordersService.create(user, dto);
  }

  @Post(':id/repeat')
  @Roles(Role.SALES_EXECUTIVE, Role.CUSTOMER)
  @Audit('ORDER_REPEATED', 'Order')
  repeat(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.ordersService.repeat(user, id);
  }

  @Get()
  findAll(@CurrentUser() user: AuthUser, @Query() query: ListOrdersDto) {
    return this.ordersService.findAll(user, query, {
      status: query.status,
      customerId: query.customerId,
      salesExecutiveId: query.salesExecutiveId,
    });
  }

  @Get(':id')
  findOne(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.ordersService.findOne(user, id);
  }

  @Patch(':id/approve')
  @Roles(Role.SUPER_ADMIN, Role.ADMIN)
  @Audit('ORDER_APPROVED', 'Order')
  approve(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: ApproveOrderDto) {
    return this.ordersService.approve(user, id, dto);
  }

  @Patch(':id/reject')
  @Roles(Role.SUPER_ADMIN, Role.ADMIN)
  @Audit('ORDER_REJECTED', 'Order')
  reject(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: RejectOrderDto) {
    return this.ordersService.reject(user, id, dto);
  }

  @Patch(':id/cancel')
  @Roles(Role.SUPER_ADMIN, Role.ADMIN)
  @Audit('ORDER_CANCELLED', 'Order')
  cancel(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: CancelOrderDto) {
    return this.ordersService.cancel(user, id, dto);
  }

  @Patch(':id/delay')
  @Roles(Role.SUPER_ADMIN, Role.ADMIN, Role.STORE_MANAGER)
  @Audit('ORDER_DELAYED', 'Order')
  delay(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: DelayOrderDto) {
    return this.ordersService.delay(user, id, dto);
  }

  @Patch(':id/priority')
  @Roles(Role.SUPER_ADMIN, Role.ADMIN)
  @Audit('ORDER_PRIORITY_SET', 'Order')
  setPriority(@Param('id') id: string, @Body('priority') priority: number) {
    return this.ordersService.setPriority(id, priority);
  }
}
