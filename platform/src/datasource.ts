import { DataSource } from 'typeorm';
import { AlertRule } from './entities/alert-rule.entity';
import { AlertEvent } from './entities/alert-event.entity';
import { Operation } from './entities/operation.entity';
import { Vehicle } from './entities/vehicle.entity';
import { Device } from './entities/device.entity';
import { User } from './entities/user.entity';
import { Tenant } from './entities/tenant.entity';
import { Contract } from './entities/contract.entity';
import { Telemetry } from './entities/telemetry.entity';
import { Geofence } from './entities/geofence.entity';
import { ConnectionLog } from './entities/connection-log.entity';
import { Webhook } from './entities/webhook.entity';
import { WebhookDelivery } from './entities/webhook-delivery.entity';
import { EmailTemplate } from './entities/email-template.entity';
import { PasswordResetToken } from './entities/password-reset-token.entity';
import { InviteToken } from './entities/invite-token.entity';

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
  migrations: [__dirname + '/migrations/*.{ts,js}'],
  migrationsTableName: 'migrations',
});
