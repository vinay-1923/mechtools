import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { InventoryService } from './inventory.service';
import { CreateWarehouseDto } from './dto/warehouse.dto';
import {
  StockAdjustmentDto,
  StockInDto,
  StockOutDto,
  StockTransferDto,
} from './dto/stock-movement.dto';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AuthUser } from '../common/interfaces/auth-user.interface';
import { PaginationDto } from '../common/dto/pagination.dto';
import { Audit } from '../common/decorators/audit.decorator';

@ApiTags('inventory')
@ApiBearerAuth()
@Controller({ path: 'inventory', version: '1' })
@Roles(Role.SUPER_ADMIN, Role.ADMIN)
export class InventoryController {
  constructor(private readonly inventoryService: InventoryService) {}

  @Post('warehouses')
  createWarehouse(@Body() dto: CreateWarehouseDto) {
    return this.inventoryService.createWarehouse(dto);
  }

  @Get('warehouses')
  warehouses() {
    return this.inventoryService.warehouses();
  }

  @Post('stock-in')
  @Audit('STOCK_IN', 'StockItem')
  stockIn(@CurrentUser() user: AuthUser, @Body() dto: StockInDto) {
    return this.inventoryService.stockIn(dto, user.id);
  }

  @Post('stock-out')
  @Audit('STOCK_OUT', 'StockItem')
  stockOut(@CurrentUser() user: AuthUser, @Body() dto: StockOutDto) {
    return this.inventoryService.stockOut(dto, user.id);
  }

  @Post('adjust')
  @Audit('STOCK_ADJUSTED', 'StockItem')
  adjust(@CurrentUser() user: AuthUser, @Body() dto: StockAdjustmentDto) {
    return this.inventoryService.adjust(dto, user.id);
  }

  @Post('transfer')
  @Audit('STOCK_TRANSFERRED', 'StockItem')
  transfer(@CurrentUser() user: AuthUser, @Body() dto: StockTransferDto) {
    return this.inventoryService.transfer(dto, user.id);
  }

  @Get('low-stock')
  lowStock() {
    return this.inventoryService.lowStockAlerts();
  }

  @Get('history')
  history(
    @Query() query: PaginationDto,
    @Query('productId') productId?: string,
    @Query('warehouseId') warehouseId?: string,
  ) {
    return this.inventoryService.history(query, productId, warehouseId);
  }
}
