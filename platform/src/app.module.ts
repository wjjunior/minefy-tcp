import { Module, MiddlewareConsumer, NestModule } from '@nestjs/common';
import { APP_GUARD, APP_FILTER } from '@nestjs/core';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { ConfigModule, MinefyConfigService } from './config';
import { HealthModule } from './health/health.module';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { TenantModule, TenantMiddleware } from './common/tenant';
import { RolesGuard } from './common/rbac';
import { WebSocketModule } from './websocket/websocket.module';
import { Tenant } from './entities/tenant.entity';
import { Contract } from './entities/contract.entity';
import { Operation } from './entities/operation.entity';
import { User } from './entities/user.entity';
import { Device } from './entities/device.entity';
import { Vehicle } from './entities/vehicle.entity';
import { Telemetry } from './entities/telemetry.entity';
import { Geofence } from './entities/geofence.entity';
import { AlertRule } from './entities/alert-rule.entity';
import { AlertEvent } from './entities/alert-event.entity';
import { ConnectionLog } from './entities/connection-log.entity';
import { Webhook } from './entities/webhook.entity';
import { WebhookDelivery } from './entities/webhook-delivery.entity';
import { EmailTemplate } from './entities/email-template.entity';
import { PasswordResetToken } from './entities/password-reset-token.entity';
import { InviteToken } from './entities/invite-token.entity';
import { OperationsModule } from './operations/operations.module';
import { VehiclesModule } from './vehicles/vehicles.module';
import { GeofencesModule } from './geofences/geofences.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { TelemetryModule } from './telemetry/telemetry.module';
import { TenantsModule } from './tenants/tenants.module';
import { DevicesModule } from './devices/devices.module';
import { AlertRulesModule } from './alert-rules/alert-rules.module';
import { AlertEngineModule } from './alert-engine/alert-engine.module';
import { AlertEventsModule } from './alert-events/alert-events.module';
import { AlertNotificationsModule } from './alert-notifications/alert-notifications.module';
import { GraphqlModule } from './graphql/graphql.module';
import { GraphqlExceptionFilter } from './graphql/filters/graphql-exception.filter';
import { AdminModule } from './admin/admin.module';

@Module({
  imports: [
    ConfigModule,
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [MinefyConfigService],
      useFactory: (config: MinefyConfigService) => ({
        type: 'postgres',
        host: config.get('DB_HOST'),
        port: config.get('DB_PORT'),
        database: config.get('DB_NAME'),
        username: config.get('DB_USER'),
        password: config.get('DB_PASSWORD'),
        synchronize: config.typeormSynchronize,
        logging: config.isDevelopment,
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
      }),
    }),
    ThrottlerModule.forRootAsync({
      imports: [ConfigModule],
      inject: [MinefyConfigService],
      useFactory: (config: MinefyConfigService) => [
        {
          ttl: config.throttleTtl * 1000, // convert to ms
          limit: config.throttleLimit,
        },
      ],
    }),
    GraphqlModule,
    HealthModule,
    AuthModule,
    UsersModule,
    TenantModule,
    WebSocketModule,
    // Feature modules
    OperationsModule,
    VehiclesModule,
    GeofencesModule,
    DashboardModule,
    TelemetryModule,
    TenantsModule,
    DevicesModule,
    AlertRulesModule,
    AlertEngineModule,
    AlertEventsModule,
    AlertNotificationsModule,
    AdminModule,
  ],
  providers: [
    {
      provide: APP_FILTER,
      useClass: GraphqlExceptionFilter,
    },
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
    {
      provide: APP_GUARD,
      useClass: RolesGuard,
    },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(TenantMiddleware).forRoutes('*');
  }
}
