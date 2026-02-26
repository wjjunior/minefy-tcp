import { Module, MiddlewareConsumer, NestModule } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { GraphQLModule } from '@nestjs/graphql';
import { ApolloDriver, ApolloDriverConfig } from '@nestjs/apollo';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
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
import { OperationsModule } from './operations/operations.module';
import { VehiclesModule } from './vehicles/vehicles.module';
import { GeofencesModule } from './geofences/geofences.module';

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
          AlertRule,
          AlertEvent,
          ConnectionLog,
        ],
      }),
    }),
    ThrottlerModule.forRoot([
      {
        ttl: 60000, // 60 seconds
        limit: 100, // 100 requests per minute
      },
    ]),
    GraphQLModule.forRoot<ApolloDriverConfig>({
      driver: ApolloDriver,
      autoSchemaFile: 'src/schema.gql',
      sortSchema: true,
      playground: true,
      context: ({ req }: { req: { user?: unknown } }) => ({ req }),
    }),
    HealthModule,
    AuthModule,
    UsersModule,
    TenantModule,
    WebSocketModule,
    // Feature modules
    OperationsModule,
    VehiclesModule,
    GeofencesModule,
  ],
  providers: [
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
