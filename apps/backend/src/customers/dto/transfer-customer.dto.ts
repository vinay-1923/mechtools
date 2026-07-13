import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class TransferCustomerDto {
  @ApiProperty({ description: 'User ID of the sales executive to transfer ownership to.' })
  @IsString()
  toUserId: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  reason?: string;
}
