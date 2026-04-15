# Alert Notifications Module

This module implements the notification system for Minefy alerts, including email and webhook delivery.

## Features

### MNY-98: Email Notifications

- **Multiple Providers**: Supports SendGrid, AWS SES, and SMTP
- **Customizable Templates**: Email templates per operation and alert type
- **Asynchronous Delivery**: Queue-based processing with Bull/Redis
- **REST API**: `POST /api/alerts/notify/email`

### MNY-99: Webhook Notifications

- **Per-Operation Configuration**: Webhooks scoped per operation
- **Retry with Exponential Backoff**: Up to 3 attempts with exponential backoff
- **Signature Validation**: HMAC-SHA256 for integrity verification
- **REST API**: `POST /api/alerts/webhook`

## Configuration

### Environment Variables

```bash
# Email Configuration
EMAIL_PROVIDER=smtp          # Options: smtp, sendgrid, ses
EMAIL_FROM_ADDRESS=alerts@minefy.io
EMAIL_FROM_NAME=Minefy Alerts

# SMTP
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-password

# SendGrid
SENDGRID_API_KEY=SG.xxx

# AWS SES
AWS_ACCESS_KEY_ID=AKIA...
AWS_SECRET_ACCESS_KEY=...
AWS_REGION=us-east-1
```

## Usage

### Send Alert Email

```bash
POST /api/alerts/notify/email
Authorization: Bearer <token>
Content-Type: application/json

{
  "alertEventId": "123",
  "operationId": 1,
  "to": "user@example.com",
  "subject": "Speed Alert",
  "htmlContent": "<p>Alert...</p>",
  "textContent": "Alert..."
}
```

### Send Webhook

```bash
POST /api/alerts/webhook
Authorization: Bearer <token>
Content-Type: application/json
X-Minefy-Signature: <signature>
X-Minefy-Timestamp: <timestamp>

{
  "webhookId": "1",
  "url": "https://example.com/webhook",
  "eventType": "alert.triggered",
  "payload": { ... }
}
```

### Test Webhook

```bash
POST /api/alerts/webhook/test
Authorization: Bearer <token>
Content-Type: application/json

{
  "webhookId": 1
}
```

## Webhook Payload

When an alert is triggered, the following payload is sent:

```json
{
  "event": "alert.triggered",
  "timestamp": "2024-01-01T00:00:00Z",
  "data": {
    "alertEventId": "123",
    "alertRuleId": 1,
    "ruleType": "speed",
    "vehicleId": 1,
    "deviceId": 1,
    "operationId": 1,
    "triggerValue": "120 km/h",
    "triggeredAt": "2024-01-01T00:00:00Z",
    "vehicle": {
      "id": 1,
      "plate": "ABC1234",
      "model": "Volvo FH"
    },
    "device": {
      "id": 1,
      "imei": "123456789",
      "deviceId": 100
    }
  }
}
```

## Signature Validation

The signature is generated using HMAC-SHA256:

```
signature = HMAC-SHA256(secret, timestamp + "." + payload)
```

Headers sent:
- `X-Minefy-Webhook-ID`: Unique webhook ID
- `X-Minefy-Event-Type`: Event type
- `X-Minefy-Signature`: HMAC signature
- `X-Minefy-Timestamp`: Timestamp in milliseconds

## Retry Policy

- **Attempt 1**: Immediate
- **Attempt 2**: 2 seconds + jitter
- **Attempt 3**: 4 seconds + jitter
- **Attempt 4**: 8 seconds + jitter

Maximum delay: 1 hour

## GraphQL

### Queries

```graphql
webhooks(operationId: Int!): [Webhook]
webhook(id: Int!): Webhook
webhookDeliveries(webhookId: Int!, limit: Int): [WebhookDelivery]
emailTemplates(operationId: Int!): [EmailTemplate]
emailTemplate(id: Int!): EmailTemplate
```

### Mutations

```graphql
createWebhook(input: CreateWebhookInput!): Webhook
updateWebhook(id: Int!, input: UpdateWebhookInput!): Webhook
deleteWebhook(id: Int!): Boolean
regenerateWebhookSecret(id: Int!): Webhook

createEmailTemplate(input: CreateEmailTemplateInput!): EmailTemplate
updateEmailTemplate(id: Int!, input: UpdateEmailTemplateInput!): EmailTemplate
deleteEmailTemplate(id: Int!): Boolean
```

## Module Structure

```
src/alert-notifications/
├── alert-notifications.module.ts
├── alert-notifications.service.ts
├── alert-notifications.controller.ts
├── alert-notifications.resolver.ts
├── email-providers.service.ts
├── dto/
│   ├── webhook.dto.ts
│   ├── email-template.dto.ts
│   ├── send-email.dto.ts
│   └── send-webhook.dto.ts
├── types/
│   ├── notification.types.ts
│   ├── webhook.inputs.ts
│   └── email-template.inputs.ts
├── processors/
│   ├── email.processor.ts
│   └── webhook.processor.ts
├── templates/
│   └── alert-email.template.ts
└── __tests__/
    ├── alert-notifications.service.spec.ts
    └── alert-notifications.controller.spec.ts
```
