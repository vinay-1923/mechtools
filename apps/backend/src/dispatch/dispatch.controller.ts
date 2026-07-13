import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { DispatchService } from './dispatch.service';
import { OrdersService } from '../orders/orders.service';
import { DispatchDetailsDto } from './dto/dispatch.dto';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AuthUser } from '../common/interfaces/auth-user.interface';
import { Audit } from '../common/decorators/audit.decorator';

@ApiTags('dispatch')
@ApiBearerAuth()
@Controller({ path: 'orders/:orderId/dispatch', version: '1' })
export class DispatchController {
  constructor(
    private readonly dispatchService: DispatchService,
    private readonly ordersService: OrdersService,
  ) {}

  @Get()
  @Roles(Role.SUPER_ADMIN, Role.ADMIN, Role.SALES_EXECUTIVE, Role.STORE_MANAGER, Role.CUSTOMER)
  async find(@CurrentUser() user: AuthUser, @Param('orderId') orderId: string) {
    await this.ordersService.findOne(user, orderId); // enforces ownership scoping
    return this.dispatchService.findByOrder(orderId);
  }

  @Post('packing')
  @Roles(Role.SUPER_ADMIN, Role.ADMIN, Role.STORE_MANAGER)
  @Audit('DISPATCH_PACKING_STARTED', 'Dispatch')
  startPacking(@CurrentUser() user: AuthUser, @Param('orderId') orderId: string) {
    return this.dispatchService.startPacking(orderId, user.id);
  }

  @Patch('ready')
  @Roles(Role.SUPER_ADMIN, Role.ADMIN, Role.STORE_MANAGER)
  @Audit('DISPATCH_READY', 'Dispatch')
  markReady(@CurrentUser() user: AuthUser, @Param('orderId') orderId: string) {
    return this.dispatchService.markReadyForDispatch(orderId, user.id);
  }

  @Patch('dispatch')
  @Roles(Role.SUPER_ADMIN, Role.ADMIN, Role.STORE_MANAGER)
  @Audit('DISPATCH_SENT', 'Dispatch')
  dispatchOrder(
    @CurrentUser() user: AuthUser,
    @Param('orderId') orderId: string,
    @Body() dto: DispatchDetailsDto,
  ) {
    return this.dispatchService.dispatchOrder(orderId, user.id, dto);
  }

  @Patch('delivered')
  @Roles(Role.SUPER_ADMIN, Role.ADMIN, Role.STORE_MANAGER)
  @Audit('DISPATCH_DELIVERED', 'Dispatch')
  markDelivered(@CurrentUser() user: AuthUser, @Param('orderId') orderId: string) {
    return this.dispatchService.markDelivered(orderId, user.id);
  }

  @Post('photo')
  @Roles(Role.SUPER_ADMIN, Role.ADMIN, Role.STORE_MANAGER)
  @Audit('DISPATCH_PHOTO_ADDED', 'Dispatch')
  addPhoto(@Param('orderId') orderId: string, @Body('photoUrl') photoUrl: string) {
    return this.dispatchService.addDispatchPhoto(orderId, photoUrl);
  }

  @Post('documents/challan')
  @Roles(Role.SUPER_ADMIN, Role.ADMIN, Role.STORE_MANAGER)
  @Audit('DELIVERY_CHALLAN_GENERATED', 'Document')
  generateChallan(@CurrentUser() user: AuthUser, @Param('orderId') orderId: string) {
    return this.dispatchService.generateDocument(orderId, 'DELIVERY_CHALLAN', user.id);
  }

  @Post('documents/packing-slip')
  @Roles(Role.SUPER_ADMIN, Role.ADMIN, Role.STORE_MANAGER)
  @Audit('PACKING_SLIP_GENERATED', 'Document')
  generatePackingSlip(@CurrentUser() user: AuthUser, @Param('orderId') orderId: string) {
    return this.dispatchService.generateDocument(orderId, 'PACKING_SLIP', user.id);
  }
}
