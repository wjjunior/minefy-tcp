import { IsString, IsOptional, IsNumber, Min } from 'class-validator';
import { Type } from 'class-transformer';

export class ListVehicleDto {
  @IsNumber()
  @IsOptional()
  @Type(() => Number)
  operationId?: number;

  @IsString()
  @IsOptional()
  plate?: string;

  @IsNumber()
  @IsOptional()
  @Min(1)
  @Type(() => Number)
  page?: number;

  @IsNumber()
  @IsOptional()
  @Min(1)
  @Type(() => Number)
  limit?: number;
}
