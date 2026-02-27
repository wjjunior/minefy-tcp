import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Logger, UseGuards, Inject } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Server, Socket } from 'socket.io';
import { createClient, RedisClientType } from 'redis';
import { JwtPayload } from '../auth/jwt.strategy';
import { WsJwtGuard } from './ws-jwt.guard';
import { TelemetryResolver } from '../telemetry/telemetry.resolver';
import { Telemetry } from '../entities/telemetry.entity';

interface AuthenticatedSocket extends Socket {
  user?: JwtPayload;
}

interface TelemetryMessage {
  event: string;
  timestamp: string;
  device_id: number;
  imei: string;
  tenant_id: number | null;
  record_count: number;
  data: Record<string, unknown>;
}

@WebSocketGateway({ namespace: '/telemetry', cors: { origin: '*' } })
export class TelemetryGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect
{
  private readonly logger = new Logger(TelemetryGateway.name);
  private subscriber: RedisClientType | null = null;

  @WebSocketServer()
  server!: Server;

  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    @Inject(TelemetryResolver) private readonly telemetryResolver: TelemetryResolver,
  ) {}

  async afterInit(): Promise<void> {
    // Support either REDIS_URL or REDIS_HOST/REDIS_PORT for compatibility across PRs
    const redisUrlFromEnv = this.configService.get<string>('REDIS_URL');
    const redisHost = this.configService.get<string>('REDIS_HOST', 'localhost');
    const redisPort = this.configService.get<number>('REDIS_PORT', 6379);
    const redisUrl = redisUrlFromEnv || `redis://${redisHost}:${redisPort}/0`;

    try {
      this.subscriber = createClient({ url: redisUrl }) as RedisClientType;
      await this.subscriber.connect();

      await this.subscriber.subscribe(
        'telemetry:received',
        (message: string) => {
          this.handleRedisMessage(message);
        },
      );

      this.logger.log('Redis subscriber connected, listening on telemetry:received');
    } catch (err) {
      this.logger.error(`Failed to connect Redis subscriber: ${(err as Error).message}`);
    }
  }

  handleConnection(client: Socket): void {
    const token =
      client.handshake?.auth?.token ||
      client.handshake?.headers?.authorization?.replace('Bearer ', '');

    if (!token) {
      this.logger.warn('Client connected without token, disconnecting');
      client.emit('error', { message: 'Authentication required' });
      client.disconnect(true);
      return;
    }

    try {
      const payload = this.jwtService.verify<JwtPayload>(token, {
        secret: this.configService.getOrThrow<string>('JWT_SECRET'),
      });
      ((client as unknown) as AuthenticatedSocket).user = payload;

      // Join tenant-specific room
      if (payload.tenantId) {
        client.join(`tenant:${payload.tenantId}`);
      }

      this.logger.log(
        `Client connected: ${client.id} (tenant=${payload.tenantId}, role=${payload.role})`,
      );
    } catch (err) {
      this.logger.warn(`Client auth failed: ${(err as Error).message}`);
      client.emit('error', { message: 'Invalid or expired token' });
      client.disconnect(true);
    }
  }

  handleDisconnect(client: Socket): void {
    this.logger.log(`Client disconnected: ${client.id}`);
  }

  /**
   * Handle incoming Redis telemetry message.
   * Filters by tenant_id and forwards only to authorized clients.
   */
  private async handleRedisMessage(rawMessage: string): Promise<void> {
    let message: TelemetryMessage;
    try {
      message = JSON.parse(rawMessage);
    } catch {
      this.logger.warn('Invalid JSON from Redis');
      return;
    }

    const tenantId = message.tenant_id;

    if (tenantId) {
      // Send to tenant room only
      this.server.to(`tenant:${tenantId}`).emit('telemetry:update', message);

      // Also publish to GraphQL subscriptions
      try {
        // Create a Telemetry entity from the message
        const telemetry = new Telemetry();
        telemetry.deviceId = message.device_id;
        telemetry.recordedAt = new Date(message.timestamp);
        telemetry.receivedAt = new Date();
        telemetry.extendedData = message.data;

        // Extract position data if available
        if (message.data.latitude && message.data.longitude) {
          telemetry.latitude = message.data.latitude as number;
          telemetry.longitude = message.data.longitude as number;
          telemetry.position = {
            type: 'Point',
            coordinates: [message.data.longitude, message.data.latitude],
          };
        }

        // Extract other telemetry fields
        if (message.data.speed !== undefined) telemetry.speed = message.data.speed as number;
        if (message.data.direction !== undefined) telemetry.direction = message.data.direction as number;
        if (message.data.fuel_level !== undefined) telemetry.fuelLevel = message.data.fuel_level as number;
        if (message.data.engine_rpm !== undefined) telemetry.engineRpm = message.data.engine_rpm as number;

        // Publish to GraphQL subscriptions
        await TelemetryResolver.publishTelemetryUpdate(telemetry);
      } catch (error) {
        this.logger.error('Failed to publish to GraphQL subscription', error);
      }
    }
    // If no tenant_id on the message, don't broadcast (unassigned device)
  }

  async onModuleDestroy(): Promise<void> {
    if (this.subscriber) {
      try {
        await this.subscriber.unsubscribe('telemetry:received');
        await this.subscriber.disconnect();
      } catch {
        // ignore
      }
    }
  }
}
