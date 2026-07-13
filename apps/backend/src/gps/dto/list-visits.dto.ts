import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';
import { PaginationDto } from '../../common/dto/pagination.dto';

export class ListVisitsDto extends PaginationDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  customerId?: string;

  @ApiPropertyOptional({ description: 'Admin/Super Admin only — Sales Executives are always scoped to themselves.' })
  @IsOptional()
  @IsString()
  salesExecutiveId?: string;
}
