import { IsOptional, IsInt, Min, Max, IsString } from 'class-validator';

export class ListVehicleDto {
  @IsOptional()
  @IsInt()
  operationId?: number;

  @IsOptional()
  @IsString()
  plate?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  page?: number = 1;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 25;
}
