import { ApiPropertyOptional } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { IsEnum, IsOptional } from 'class-validator';
import { PaginationDto } from '../../common/dto/pagination.dto';

/**
 * Query params for GET /users. A single DTO validated as one object —
 * splitting `role` into its own `@Query('role')` alongside `@Query() query:
 * PaginationDto` would make the ValidationPipe reject the whole request
 * (forbidNonWhitelisted sees `role` as an unknown property on PaginationDto).
 */
export class ListUsersDto extends PaginationDto {
  @ApiPropertyOptional({ enum: Role })
  @IsOptional()
  @IsEnum(Role)
  role?: Role;
}
