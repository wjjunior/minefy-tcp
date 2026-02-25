import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
} from '@nestjs/websockets';
import { Logger, UseGuards } from '@nestjs/common';
import { Server, Socket } from 'socket.io';
import { RedisSubscriberService, RedisEventHandler } from './redis-subscriber.service';
import {
  TelemetryReceivedEvent,
  DeviceConnectedEvent,
  DeviceDisconnectedEvent,
  DeviceRegisteredEvent,
} from './dto/telemetry-events.dto';

interface JoinOperationPayload {
  operation_id: string;
}

@WebSocketGateway({
  cors: {
    origin: '*', // Configure properly in production
  },
  namespace: /^\/(telemetry|devices)$/, // Support both /telemetry and /devices
})
export class TelemetryGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect, RedisEventHandler
{
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(TelemetryGateway.name);
  private deviceRateLimiter = new Map<string, { lastEmit: number; count: number }>();
  private readonly RATE_LIMIT_WINDOW_MS = 1000; // 1 second
  private readonly MAX_MESSAGES_PER_WINDOW = 1;

  constructor(private redisSubscriber: RedisSubscriberService) {}

  afterInit(server: Server) {
    this.logger.log('WebSocket Gateway initialized');
    this.logger.log('Namespaces: /telemetry, /devices');
    
    // Register this gateway as the event handler for Redis messages
    this.redisSubscriber.setEventHandler(this);
  }

  handleConnection(client: Socket) {
    const namespace = client.nsp.name;
    this.logger.log(`Client connected: ${client.id} on namespace ${namespace}`);
  }

  handleDisconnect(client: Socket) {
    const namespace = client.nsp.name;
    this.logger.log(`Client disconnected: ${client.id} from namespace ${namespace}`);
  }

  @SubscribeMessage('join_operation')
  handleJoinOperation(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: JoinOperationPayload,
  ) {
    const { operation_id } = payload;
    
    if (!operation_id) {
      client.emit('error', { message: 'operation_id is required' });
      return;
    }

    const room = `operation:${operation_id}`;
    client.join(room);
    
    this.logger.log(`Client ${client.id} joined room ${room}`);
    client.emit('joined', { operation_id, room });
  }

  @SubscribeMessage('leave_operation')
  handleLeaveOperation(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: JoinOperationPayload,
  ) {
    const { operation_id } = payload;
    
    if (!operation_id) {
      client.emit('error', { message: 'operation_id is required' });
      return;
    }

    const room = `operation:${operation_id}`;
    client.leave(room);
    
    this.logger.log(`Client ${client.id} left room ${room}`);
    client.emit('left', { operation_id, room });
  }

  // Redis Event Handlers

  onTelemetryReceived(event: TelemetryReceivedEvent): void {
    if (!this.checkRateLimit(event.device_id)) {
      this.logger.warn(`Rate limit exceeded for device ${event.device_id}`);
      return;
    }

    // TODO: Get operation_id from device entity
    // For now, emit to a default room or implement device->operation lookup
    const room = `operation:default`; // Replace with actual operation_id from device
    
    this.server
      .of('/telemetry')
      .to(room)
      .emit('telemetry:received', event);
    
    this.logger.debug(`Emitted telemetry for device ${event.device_id} to room ${room}`);
  }

  onDeviceConnected(event: DeviceConnectedEvent): void {
    const room = `operation:default`; // Replace with actual operation_id
    
    this.server
      .of('/devices')
      .to(room)
      .emit('device:connected', event);
    
    this.logger.log(`Device connected: ${event.device_id}`);
  }

  onDeviceDisconnected(event: DeviceDisconnectedEvent): void {
    const room = `operation:default`; // Replace with actual operation_id
    
    this.server
      .of('/devices')
      .to(room)
      .emit('device:disconnected', event);
    
    this.logger.log(`Device disconnected: ${event.device_id}`);
  }

  onDeviceRegistered(event: DeviceRegisteredEvent): void {
    const room = `operation:default`; // Replace with actual operation_id
    
    this.server
      .of('/devices')
      .to(room)
      .emit('device:registered', event);
    
    this.logger.log(`Device registered: ${event.device_id}`);
  }

  // Rate Limiting

  private checkRateLimit(deviceId: string): boolean {
    const now = Date.now();
    const limiter = this.deviceRateLimiter.get(deviceId);

    if (!limiter) {
      this.deviceRateLimiter.set(deviceId, { lastEmit: now, count: 1 });
      return true;
    }

    const timeSinceLastEmit = now - limiter.lastEmit;

    if (timeSinceLastEmit >= this.RATE_LIMIT_WINDOW_MS) {
      // Window expired, reset
      limiter.lastEmit = now;
      limiter.count = 1;
      return true;
    }

    if (limiter.count >= this.MAX_MESSAGES_PER_WINDOW) {
      // Rate limit exceeded
      return false;
    }

    limiter.count++;
    return true;
  }

  // Cleanup rate limiter periodically (prevent memory leak)
  private cleanupRateLimiter() {
    const now = Date.now();
    const threshold = this.RATE_LIMIT_WINDOW_MS * 10; // Keep for 10 windows

    for (const [deviceId, limiter] of this.deviceRateLimiter.entries()) {
      if (now - limiter.lastEmit > threshold) {
        this.deviceRateLimiter.delete(deviceId);
      }
    }
  }
}
