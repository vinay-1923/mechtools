import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { Roles } from '../common/decorators/roles.decorator';
import { PaginationDto, paginate } from '../common/dto/pagination.dto';

@ApiTags('audit-log')
@ApiBearerAuth()
@Controller({ path: 'audit-log', version: '1' })
@Roles(Role.SUPER_ADMIN)
export class AuditLogController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async findAll(
    @Query() query: PaginationDto,
    @Query('entityType') entityType?: string,
    @Query('userId') userId?: string,
  ) {
    const where = {
      ...(entityType ? { entityType } : {}),
      ...(userId ? { userId } : {}),
    };
    const [items, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        where,
        skip: query.skip,
        take: query.limit,
        orderBy: { createdAt: 'desc' },
        include: { user: { select: { id: true, name: true, role: true } } },
      }),
      this.prisma.auditLog.count({ where }),
    ]);
    return paginate(items, total, query.page, query.limit);
  }
}
