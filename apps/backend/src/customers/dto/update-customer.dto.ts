import { ApiPropertyOptional, OmitType, PartialType } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsString } from 'class-validator';
import { CreateCustomerDto } from './create-customer.dto';

export class UpdateCustomerDto extends PartialType(
  OmitType(CreateCustomerDto, ['salesExecutiveId'] as const),
) {
  @ApiPropertyOptional({ description: 'Staff-only remarks, never shown to the customer.' })
  @IsOptional()
  @IsString()
  internalRemarks?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
