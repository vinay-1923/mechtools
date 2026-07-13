import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class DispatchDetailsDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  courier?: string;

  @ApiProperty()
  @IsString()
  transportName: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  lrNumber?: string;

  @ApiProperty()
  @IsString()
  vehicleNumber: string;

  @ApiProperty()
  @IsString()
  driverName: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  trackingNumber?: string;
}
