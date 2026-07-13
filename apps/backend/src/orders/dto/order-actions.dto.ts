import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsOptional, IsString } from 'class-validator';

export class ApproveOrderDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  expectedDispatchDate?: string;
}

export class RejectOrderDto {
  @ApiProperty()
  @IsString()
  reason: string;
}

export class DelayOrderDto {
  @ApiProperty()
  @IsString()
  delayReason: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  newExpectedDispatchDate?: string;
}

export class CancelOrderDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  reason?: string;
}
