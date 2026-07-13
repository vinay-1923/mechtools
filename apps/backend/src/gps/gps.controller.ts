import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { GpsService } from './gps.service';
import { CheckInDto, CheckOutDto, GeoPointDto } from './dto/gps.dto';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AuthUser } from '../common/interfaces/auth-user.interface';
import { PaginationDto } from '../common/dto/pagination.dto';

@ApiTags('gps')
@ApiBearerAuth()
@Controller({ path: 'gps', version: '1' })
export class GpsController {
  constructor(private readonly gpsService: GpsService) {}

  @Post('duty/start')
  @Roles(Role.SALES_EXECUTIVE)
  startDuty(@CurrentUser() user: AuthUser, @Body() dto: GeoPointDto) {
    return this.gpsService.startDuty(user.id, dto);
  }

  @Post('duty/end')
  @Roles(Role.SALES_EXECUTIVE)
  endDuty(@CurrentUser() user: AuthUser, @Body() dto: GeoPointDto) {
    return this.gpsService.endDuty(user.id, dto);
  }

  @Get('duty/history')
  @Roles(Role.SALES_EXECUTIVE)
  dutyHistory(@CurrentUser() user: AuthUser, @Query() query: PaginationDto) {
    return this.gpsService.dutyHistory(user.id, query);
  }

  @Post('ping')
  @Roles(Role.SALES_EXECUTIVE)
  ping(@CurrentUser() user: AuthUser, @Body() dto: GeoPointDto) {
    return this.gpsService.recordPing(user.id, dto);
  }

  @Get('live')
  @Roles(Role.SUPER_ADMIN, Role.ADMIN)
  live() {
    return this.gpsService.liveLocations();
  }

  @Post('visits/check-in')
  @Roles(Role.SALES_EXECUTIVE)
  checkIn(@CurrentUser() user: AuthUser, @Body() dto: CheckInDto) {
    return this.gpsService.checkIn(user.id, dto.customerId, dto, dto.notes);
  }

  @Post('visits/:id/check-out')
  @Roles(Role.SALES_EXECUTIVE)
  checkOut(
    @CurrentUser() user: AuthUser,
    @Param('id') visitId: string,
    @Body() dto: CheckOutDto,
  ) {
    return this.gpsService.checkOut(user.id, visitId, dto, dto.notes);
  }

  @Get('visits')
  @Roles(Role.SUPER_ADMIN, Role.ADMIN, Role.SALES_EXECUTIVE)
  visits(
    @CurrentUser() user: AuthUser,
    @Query() query: PaginationDto,
    @Query('customerId') customerId?: string,
    @Query('salesExecutiveId') salesExecutiveId?: string,
  ) {
    const scopedSalesExecutiveId =
      user.role === Role.SALES_EXECUTIVE ? user.id : salesExecutiveId;
    return this.gpsService.visitHistory(scopedSalesExecutiveId, query, customerId);
  }
}
