import { IsString, IsOptional, IsInt, IsArray, IsEnum } from 'class-validator';
import { WebhookStatus } from '../../entities/webhook.entity';

export class CreateWebhookDto {
  @IsInt()
  operationId!: number;

  @IsString()
  url!: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  events?: string[];

  @IsOptional()
  @IsInt()
  retryCount?: number;

  @IsOptional()
  @IsEnum(WebhookStatus)
  status?: WebhookStatus;
}

export class UpdateWebhookDto {
  @IsOptional()
  @IsString()
  url?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  events?: string[];

  @IsOptional()
  @IsInt()
  retryCount?: number;

  @IsOptional()
  @IsEnum(WebhookStatus)
  status?: WebhookStatus;
}
