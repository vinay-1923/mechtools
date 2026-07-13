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
import { UsersService } from './users.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { Roles } from '../common/decorators/roles.decorator';
import { PaginationDto } from '../common/dto/pagination.dto';
import { Audit } from '../common/decorators/audit.decorator';

@ApiTags('users')
@ApiBearerAuth()
@Controller({ path: 'users', version: '1' })
@Roles(Role.SUPER_ADMIN)
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Post()
  @Audit('USER_CREATED', 'User')
  create(@Body() dto: CreateUserDto) {
    return this.usersService.create(dto);
  }

  @Get()
  findAll(@Query() query: PaginationDto, @Query('role') role?: Role) {
    return this.usersService.findAll(query, role);
  }

  @Get('sales-executives')
  @Roles(Role.SUPER_ADMIN, Role.ADMIN)
  salesExecutives() {
    return this.usersService.salesExecutives();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.usersService.findOne(id);
  }

  @Patch(':id')
  @Audit('USER_UPDATED', 'User')
  update(@Param('id') id: string, @Body() dto: UpdateUserDto) {
    return this.usersService.update(id, dto);
  }

  @Patch(':id/disable')
  @Audit('USER_DISABLED', 'User')
  disable(@Param('id') id: string) {
    return this.usersService.setActive(id, false);
  }

  @Patch(':id/enable')
  @Audit('USER_ENABLED', 'User')
  enable(@Param('id') id: string) {
    return this.usersService.setActive(id, true);
  }

  @Patch(':id/reset-password')
  @Audit('USER_PASSWORD_RESET', 'User')
  resetPassword(@Param('id') id: string, @Body('password') password: string) {
    return this.usersService.resetPassword(id, password);
  }
}
