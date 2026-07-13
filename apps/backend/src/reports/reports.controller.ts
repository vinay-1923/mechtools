import { Controller, Get, Header, Query, StreamableFile } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { OrderStatus, Role } from '@prisma/client';
import { ReportsService } from './reports.service';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AuthUser } from '../common/interfaces/auth-user.interface';

@ApiTags('reports')
@ApiBearerAuth()
@Controller({ path: 'reports', version: '1' })
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get('dashboard')
  @Roles(Role.SUPER_ADMIN, Role.ADMIN, Role.SALES_EXECUTIVE)
  dashboard(@CurrentUser() user: AuthUser) {
    return this.reportsService.dashboard(user);
  }

  @Get('dispatch')
  @Roles(Role.SUPER_ADMIN, Role.ADMIN)
  dispatchReport(@Query('from') from?: string, @Query('to') to?: string) {
    return this.reportsService.dispatchReport(
      from ? new Date(from) : undefined,
      to ? new Date(to) : undefined,
    );
  }

  @Get('sales-executives')
  @Roles(Role.SUPER_ADMIN, Role.ADMIN)
  salesExecutiveReport(@Query('from') from?: string, @Query('to') to?: string) {
    return this.reportsService.salesExecutiveReport(
      from ? new Date(from) : undefined,
      to ? new Date(to) : undefined,
    );
  }

  @Get('customers')
  @Roles(Role.SUPER_ADMIN, Role.ADMIN)
  customerReport(@Query('customerId') customerId?: string) {
    return this.reportsService.customerReport(customerId);
  }

  @Get('inventory')
  @Roles(Role.SUPER_ADMIN, Role.ADMIN)
  inventoryReport() {
    return this.reportsService.inventoryReport();
  }

  @Get('daily')
  @Roles(Role.SUPER_ADMIN, Role.ADMIN)
  dailyReport(@Query('date') date?: string) {
    const day = date ? new Date(date) : new Date();
    const from = new Date(day.setHours(0, 0, 0, 0));
    const to = new Date(day.setHours(23, 59, 59, 999));
    return this.reportsService.periodReport(from, to);
  }

  @Get('monthly')
  @Roles(Role.SUPER_ADMIN, Role.ADMIN)
  monthlyReport(@Query('year') year?: string, @Query('month') month?: string) {
    const now = new Date();
    const y = year ? Number(year) : now.getFullYear();
    const m = month ? Number(month) - 1 : now.getMonth();
    const from = new Date(y, m, 1);
    const to = new Date(y, m + 1, 0, 23, 59, 59, 999);
    return this.reportsService.periodReport(from, to);
  }

  @Get('export/orders.xlsx')
  @Roles(Role.SUPER_ADMIN, Role.ADMIN, Role.SALES_EXECUTIVE)
  @Header('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
  @Header('Content-Disposition', 'attachment; filename="orders.xlsx"')
  async exportOrders(@CurrentUser() user: AuthUser, @Query('status') status?: OrderStatus) {
    const buffer = await this.reportsService.exportOrdersExcel(user, status);
    return new StreamableFile(buffer);
  }

  @Get('export/orders.pdf')
  @Roles(Role.SUPER_ADMIN, Role.ADMIN, Role.SALES_EXECUTIVE)
  @Header('Content-Type', 'application/pdf')
  @Header('Content-Disposition', 'attachment; filename="orders.pdf"')
  async exportOrdersPdf(@CurrentUser() user: AuthUser, @Query('status') status?: OrderStatus) {
    const buffer = await this.reportsService.exportOrdersPdf(user, status);
    return new StreamableFile(buffer);
  }
}
