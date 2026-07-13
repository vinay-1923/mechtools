import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { SearchService } from './search.service';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AuthUser } from '../common/interfaces/auth-user.interface';

@ApiTags('search')
@ApiBearerAuth()
@Controller({ path: 'search', version: '1' })
@Roles(Role.SUPER_ADMIN, Role.ADMIN, Role.SALES_EXECUTIVE, Role.STORE_MANAGER)
export class SearchController {
  constructor(private readonly searchService: SearchService) {}

  @Get()
  search(@CurrentUser() user: AuthUser, @Query('q') q: string) {
    return this.searchService.search(user, q);
  }
}
