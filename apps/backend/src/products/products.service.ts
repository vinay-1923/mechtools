import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { CreateCategoryDto } from './dto/create-category.dto';
import { PaginationDto, paginate } from '../common/dto/pagination.dto';

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  // -- Categories ---------------------------------------------------------

  createCategory(dto: CreateCategoryDto) {
    return this.prisma.category.create({ data: dto });
  }

  categories() {
    return this.prisma.category.findMany({
      include: { children: true, _count: { select: { products: true } } },
      where: { parentId: null },
      orderBy: { name: 'asc' },
    });
  }

  // -- Products -------------------------------------------------------------

  async create(dto: CreateProductDto) {
    return this.prisma.product.create({
      data: {
        sku: dto.sku,
        barcode: dto.barcode,
        name: dto.name,
        description: dto.description,
        images: dto.images ?? [],
        specifications: dto.specifications as Prisma.InputJsonValue,
        unitPrice: dto.unitPrice,
        unit: dto.unit ?? 'PCS',
        categoryId: dto.categoryId,
      },
    });
  }

  async findAll(query: PaginationDto, viewerRole: Role, categoryId?: string) {
    const where: Prisma.ProductWhereInput = {
      ...(categoryId ? { categoryId } : {}),
      ...(query.search
        ? {
            OR: [
              { name: { contains: query.search, mode: 'insensitive' } },
              { sku: { contains: query.search, mode: 'insensitive' } },
              { barcode: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
    const [items, total] = await Promise.all([
      this.prisma.product.findMany({
        where,
        skip: query.skip,
        take: query.limit,
        orderBy: { createdAt: 'desc' },
        include: { category: true, stockItems: { include: { warehouse: true } } },
      }),
      this.prisma.product.count({ where }),
    ]);
    return paginate(
      items.map((p) => this.withStockSummary(p, viewerRole)),
      total,
      query.page,
      query.limit,
    );
  }

  async findOne(id: string, viewerRole: Role) {
    const product = await this.prisma.product.findUnique({
      where: { id },
      include: { category: true, stockItems: { include: { warehouse: true } } },
    });
    if (!product) throw new NotFoundException('Product not found');
    return this.withStockSummary(product, viewerRole);
  }

  async update(id: string, dto: UpdateProductDto) {
    const existing = await this.prisma.product.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Product not found');
    return this.prisma.product.update({
      where: { id },
      data: {
        ...dto,
        specifications: dto.specifications as Prisma.InputJsonValue,
      },
    });
  }

  /** Customers may never see internal stock counts or warehouse breakdowns — only in-stock/out-of-stock. */
  private withStockSummary<
    T extends { stockItems: { currentStock: number; reservedStock: number }[] },
  >(product: T, viewerRole: Role) {
    const currentStock = product.stockItems.reduce((s, i) => s + i.currentStock, 0);
    const reservedStock = product.stockItems.reduce((s, i) => s + i.reservedStock, 0);
    const availableStock = currentStock - reservedStock;

    if (viewerRole === Role.CUSTOMER) {
      const { stockItems, ...rest } = product as any;
      return { ...rest, inStock: availableStock > 0 };
    }

    return {
      ...product,
      stockSummary: { currentStock, reservedStock, availableStock },
    };
  }
}
