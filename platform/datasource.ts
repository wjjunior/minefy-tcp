import { DataSource } from 'typeorm';
import { AlertRule } from './src/entities/alert-rule.entity';
import { AlertEvent } from './src/entities/alert-event.entity';
import { Operation } from './src/entities/operation.entity';
import { Vehicle } from './src/entities/vehicle.entity';
import { Device } from './src/entities/device.entity';
import { User } from './src/entities/user.entity';
import { Tenant } from './src/entities/tenant.entity';
import { Contract } from './src/entities/contract.entity';
import { Telemetry } from './src/entities/telemetry.entity';
import { Geofence } from './src/entities/geofence.entity';
import { ConnectionLog } from './src/entities/connection-log.entity';
import { Webhook } from './src/entities/webhook.entity';
import { WebhookDelivery } from './src/entities/webhook-delivery.entity';
import { EmailTemplate } from './src/entities/email-template.entity';
import { PasswordResetToken } from './src/entities/password-reset-token.entity';
import { InviteToken } from './src/entities/invite-token.entity';

export const AppDataSource = new DataSource({
  type: 'postgres',
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432', 10),
  database: process.env.DB_NAME || 'minefy_tcp',
  username: process.env.DB_USER || 'minefy',
  password: process.env.DB_PASSWORD || '',
  synchronize: false,
  logging: true,
  entities: [
    Tenant,
    Contract,
    Operation,
    User,
    Device,
    Vehicle,
    Telemetry,
    Geofence,
    AlertRule,
    AlertEvent,
    ConnectionLog,
    Webhook,
    WebhookDelivery,
    EmailTemplate,
    PasswordResetToken,
    InviteToken,
  ],
  migrations: [__dirname + '/src/migrations/*.{ts,js}'],
  migrationsTableName: 'migrations',
});
