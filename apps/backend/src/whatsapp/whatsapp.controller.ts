import { Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { Roles } from '../common/decorators/roles.decorator';
import { PaginationDto, paginate } from '../common/dto/pagination.dto';
import { PrismaService } from '../prisma/prisma.service';
import { WhatsappService } from './whatsapp.service';

@ApiTags('whatsapp')
@ApiBearerAuth()
@Controller({ path: 'whatsapp', version: '1' })
export class WhatsappController {
  constructor(
    private readonly whatsapp: WhatsappService,
    private readonly prisma: PrismaService,
  ) {}

  @Get('notifications')
  @Roles(Role.SUPER_ADMIN, Role.ADMIN)
  async list(@Query() query: PaginationDto) {
    const [items, total] = await Promise.all([
      this.prisma.whatsappNotification.findMany({
        skip: query.skip,
        take: query.limit,
        orderBy: { createdAt: 'desc' },
        include: { order: { select: { orderNumber: true } } },
      }),
      this.prisma.whatsappNotification.count(),
    ]);
    return paginate(items, total, query.page, query.limit);
  }

  @Post('notifications/:id/resend')
  @Roles(Role.SUPER_ADMIN, Role.ADMIN)
  async resend(@Param('id') id: string) {
    await this.whatsapp.resend(id);
    return { resent: true };
  }
}
