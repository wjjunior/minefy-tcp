import { Module } from '@nestjs/common';
import { APP_GUARD, APP_FILTER, APP_INTERCEPTOR } from '@nestjs/core';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ThrottlerModule } from '@nestjs/throttler';
import { GqlThrottlerGuard } from './common/guards/gql-throttler.guard';
import { HealthModule } from './health/health.module';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { TenantModule, TenantInterceptor } from './common/tenant';
import { RolesGuard } from './common/rbac';
import { JwtAuthGuard } from './auth/jwt-auth.guard';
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
import { OperationGeofence } from './entities/operation-geofence.entity';
import { TripAggregation } from './entities/trip-aggregation.entity';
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
import { OperationGeofencesModule } from './operation-geofences/operation-geofences.module';
import { TripsModule } from './trips/trips.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres',
        host: config.get<string>('DB_HOST', 'localhost'),
        port: config.get<number>('DB_PORT', 5432),
        database: config.get<string>('DB_NAME', 'minefy_tcp'),
        username: config.get<string>('DB_USER', 'minefy'),
        password: config.get<string>('DB_PASSWORD', ''),
        synchronize: false,
        logging: config.get<string>('NODE_ENV') !== 'production',
        entities: [
          Tenant,
          Contract,
          Operation,
          User,
          Device,
          Vehicle,
          Telemetry,
          Geofence,
          OperationGeofence,
          TripAggregation,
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
        migrationsRun: true,
      }),
    }),
    ThrottlerModule.forRoot([
      {
        ttl: 60000, // 60 seconds
        limit: 100, // 100 requests per minute
      },
    ]),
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
    OperationGeofencesModule,
    TripsModule,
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
      useClass: GqlThrottlerGuard,
    },
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: RolesGuard,
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: TenantInterceptor,
    },
  ],
})
export class AppModule {}
