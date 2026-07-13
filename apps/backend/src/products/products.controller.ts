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
import { ProductsService } from './products.service';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { CreateCategoryDto } from './dto/create-category.dto';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AuthUser } from '../common/interfaces/auth-user.interface';
import { PaginationDto } from '../common/dto/pagination.dto';
import { Audit } from '../common/decorators/audit.decorator';

@ApiTags('products')
@ApiBearerAuth()
@Controller({ path: 'products', version: '1' })
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Post('categories')
  @Roles(Role.SUPER_ADMIN, Role.ADMIN)
  createCategory(@Body() dto: CreateCategoryDto) {
    return this.productsService.createCategory(dto);
  }

  @Get('categories')
  @Roles(
    Role.SUPER_ADMIN,
    Role.ADMIN,
    Role.SALES_EXECUTIVE,
    Role.STORE_MANAGER,
    Role.CUSTOMER,
  )
  categories() {
    return this.productsService.categories();
  }

  @Post()
  @Roles(Role.SUPER_ADMIN, Role.ADMIN)
  @Audit('PRODUCT_CREATED', 'Product')
  create(@Body() dto: CreateProductDto) {
    return this.productsService.create(dto);
  }

  @Get()
  @Roles(
    Role.SUPER_ADMIN,
    Role.ADMIN,
    Role.SALES_EXECUTIVE,
    Role.STORE_MANAGER,
    Role.CUSTOMER,
  )
  findAll(
    @CurrentUser() user: AuthUser,
    @Query() query: PaginationDto,
    @Query('categoryId') categoryId?: string,
  ) {
    return this.productsService.findAll(query, user.role, categoryId);
  }

  @Get(':id')
  @Roles(
    Role.SUPER_ADMIN,
    Role.ADMIN,
    Role.SALES_EXECUTIVE,
    Role.STORE_MANAGER,
    Role.CUSTOMER,
  )
  findOne(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.productsService.findOne(id, user.role);
  }

  @Patch(':id')
  @Roles(Role.SUPER_ADMIN, Role.ADMIN)
  @Audit('PRODUCT_UPDATED', 'Product')
  update(@Param('id') id: string, @Body() dto: UpdateProductDto) {
    return this.productsService.update(id, dto);
  }
}
