export interface EmailJobData {
  to: string;
  subject: string;
  htmlContent: string;
  textContent?: string;
  alertEventId: string;
  operationId: number;
}

export interface WebhookJobData {
  webhookId: number;
  deliveryId: number;
  url: string;
  eventType: string;
  payload: Record<string, unknown>;
  secretKey: string;
  attemptCount: number;
  maxRetries: number;
}

export enum NotificationJobType {
  EMAIL = 'send-email',
  WEBHOOK = 'send-webhook',
  WEBHOOK_RETRY = 'webhook-retry',
}
