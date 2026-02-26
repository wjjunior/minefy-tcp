import { IsString, IsNumber } from 'class-validator';

export class AuthResponseDto {
  @IsString()
  accessToken!: string;

  @IsString()
  refreshToken!: string;

  @IsNumber()
  expiresIn!: number;
}
