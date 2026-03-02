import { IsString, IsUrl, IsOptional, IsObject } from 'class-validator';

export class SendWebhookDto {
  @IsString()
  webhookId!: string;

  @IsUrl()
  url!: string;

  @IsString()
  eventType!: string;

  @IsObject()
  payload!: Record<string, unknown>;

  @IsOptional()
  @IsString()
  secretKey?: string;
}
