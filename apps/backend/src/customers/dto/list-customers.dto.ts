import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';
import { PaginationDto } from '../../common/dto/pagination.dto';

export class ListCustomersDto extends PaginationDto {
  @ApiPropertyOptional({ description: 'Admin/Super Admin only — filter by assigned sales executive.' })
  @IsOptional()
  @IsString()
  salesExecutiveId?: string;
}
