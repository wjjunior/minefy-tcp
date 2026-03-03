# Módulo de Notificações de Alertas

Este módulo implementa o sistema de notificações para alertas da Minefy, incluindo envio de emails e webhooks.

## Funcionalidades

### MNY-98: Notificações por Email

- **Múltiplos Provedores**: Suporte a SendGrid, AWS SES e SMTP
- **Templates Personalizáveis**: Templates de email por operação e tipo de alerta
- **Envio Assíncrono**: Processamento em fila com Bull/Redis
- **API REST**: `POST /api/alerts/notify/email`

### MNY-99: Notificações por Webhook

- **Configuração por Operação**: Webhooks específicos por operação
- **Retry com Exponential Backoff**: Até 3 tentativas com backoff exponencial
- **Validação de Assinatura**: HMAC-SHA256 para verificação de integridade
- **API REST**: `POST /api/alerts/webhook`

## Configuração

### Variáveis de Ambiente

```bash
# Email Configuration
EMAIL_PROVIDER=smtp          # Opções: smtp, sendgrid, ses
EMAIL_FROM_ADDRESS=alerts@minefy.io
EMAIL_FROM_NAME=Minefy Alerts

# SMTP
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=seu-email@gmail.com
SMTP_PASS=sua-senha

# SendGrid
SENDGRID_API_KEY=SG.xxx

# AWS SES
AWS_ACCESS_KEY_ID=AKIA...
AWS_SECRET_ACCESS_KEY=...
AWS_REGION=us-east-1
```

## Uso

### Enviar Email de Alerta

```bash
POST /api/alerts/notify/email
Authorization: Bearer <token>
Content-Type: application/json

{
  "alertEventId": "123",
  "operationId": 1,
  "to": "user@example.com",
  "subject": "Alerta de Velocidade",
  "htmlContent": "<p>Alerta...</p>",
  "textContent": "Alerta..."
}
```

### Enviar Webhook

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

### Testar Webhook

```bash
POST /api/alerts/webhook/test
Authorization: Bearer <token>
Content-Type: application/json

{
  "webhookId": 1
}
```

## Webhook Payload

Quando um alerta é disparado, o seguinte payload é enviado:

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

## Validação de Assinatura

A assinatura é gerada usando HMAC-SHA256:

```
signature = HMAC-SHA256(secret, timestamp + "." + payload)
```

Headers enviados:
- `X-Minefy-Webhook-ID`: ID único do webhook
- `X-Minefy-Event-Type`: Tipo do evento
- `X-Minefy-Signature`: Assinatura HMAC
- `X-Minefy-Timestamp`: Timestamp em milissegundos

## Retry Policy

- **Tentativa 1**: Imediata
- **Tentativa 2**: 2 segundos + jitter
- **Tentativa 3**: 4 segundos + jitter
- **Tentativa 4**: 8 segundos + jitter

Máximo delay: 1 hora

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

## Estrutura do Módulo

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
