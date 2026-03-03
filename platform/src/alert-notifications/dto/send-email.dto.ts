import { IsString, IsEmail, IsOptional, IsObject, IsInt } from 'class-validator';

export class SendEmailDto {
  @IsString()
  alertEventId!: string;

  @IsInt()
  operationId!: number;

  @IsEmail()
  to!: string;

  @IsOptional()
  @IsString()
  templateId?: string;

  @IsOptional()
  @IsObject()
  templateData?: Record<string, unknown>;

  @IsOptional()
  @IsString()
  subject?: string;

  @IsOptional()
  @IsString()
  htmlContent?: string;

  @IsOptional()
  @IsString()
  textContent?: string;
}
