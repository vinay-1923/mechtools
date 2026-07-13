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
import { CustomersService } from './customers.service';
import { CreateCustomerDto } from './dto/create-customer.dto';
import { UpdateCustomerDto } from './dto/update-customer.dto';
import { TransferCustomerDto } from './dto/transfer-customer.dto';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AuthUser } from '../common/interfaces/auth-user.interface';
import { PaginationDto } from '../common/dto/pagination.dto';
import { Audit } from '../common/decorators/audit.decorator';

@ApiTags('customers')
@ApiBearerAuth()
@Controller({ path: 'customers', version: '1' })
@Roles(Role.SUPER_ADMIN, Role.ADMIN, Role.SALES_EXECUTIVE)
export class CustomersController {
  constructor(private readonly customersService: CustomersService) {}

  @Post()
  @Audit('CUSTOMER_CREATED', 'Customer')
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateCustomerDto) {
    return this.customersService.create(user, dto);
  }

  @Get()
  findAll(
    @CurrentUser() user: AuthUser,
    @Query() query: PaginationDto,
    @Query('salesExecutiveId') salesExecutiveId?: string,
  ) {
    return this.customersService.findAll(user, query, salesExecutiveId);
  }

  @Get(':id')
  findOne(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.customersService.findOne(user, id);
  }

  @Patch(':id')
  @Audit('CUSTOMER_UPDATED', 'Customer')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateCustomerDto,
  ) {
    return this.customersService.update(user, id, dto);
  }

  @Patch(':id/transfer')
  @Roles(Role.SUPER_ADMIN, Role.ADMIN)
  @Audit('CUSTOMER_TRANSFERRED', 'Customer')
  transfer(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: TransferCustomerDto,
  ) {
    return this.customersService.transfer(user, id, dto);
  }

  @Get(':id/transfer-history')
  history(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.customersService.history(user, id);
  }
}
