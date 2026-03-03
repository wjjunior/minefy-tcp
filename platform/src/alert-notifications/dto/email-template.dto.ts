import { IsString, IsOptional, IsInt, IsEnum } from 'class-validator';
import { EmailTemplateStatus } from '../../entities/email-template.entity';

export class CreateEmailTemplateDto {
  @IsInt()
  operationId!: number;

  @IsString()
  name!: string;

  @IsString()
  subject!: string;

  @IsString()
  htmlContent!: string;

  @IsOptional()
  @IsString()
  textContent?: string;

  @IsOptional()
  @IsEnum(EmailTemplateStatus)
  status?: EmailTemplateStatus;
}

export class UpdateEmailTemplateDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  subject?: string;

  @IsOptional()
  @IsString()
  htmlContent?: string;

  @IsOptional()
  @IsString()
  textContent?: string;

  @IsOptional()
  @IsEnum(EmailTemplateStatus)
  status?: EmailTemplateStatus;
}
