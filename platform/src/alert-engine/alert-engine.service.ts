import { Injectable, Logger, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { InjectQueue } from '@nestjs/bull';
import { DataSource, Repository } from 'typeorm';
import Redis from 'ioredis';
import { Queue } from 'bull';
import { AlertRule, AlertRuleType, AlertRuleStatus, AlertVehicleScope } from '../entities/alert-rule.entity';
import { AlertEvent, AlertEventStatus } from '../entities/alert-event.entity';
import { TelemetryReceivedEvent } from '../websocket/dto/telemetry-events.dto';
import { OFFLINE_ALERT_QUEUE } from './offline-alert.processor';
import {
  BaseEvaluator,
  EvaluationContext,
  GeofenceEventData,
  SpeedEvaluator,
  BatteryEvaluator,
  CoolantEvaluator,
  RpmEvaluator,
  FuelDropEvaluator,
  GeofenceEvaluator,
} from './evaluators';

interface VehicleInfo {
  vehicleId: number;
  operationId: number;
  timestamp: number;
}

@Injectable()
export class AlertEngineService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(AlertEngineService.name);
  private subscriber!: Redis;
  private publisher!: Redis;
  private stateManager!: Redis;
  private evaluators: Map<AlertRuleType, BaseEvaluator> = new Map();
  private vehicleCache: Map<number, VehicleInfo> = new Map();
  private readonly VEHICLE_CACHE_TTL = 5 * 60 * 1000; // 5 minutes

  constructor(
    @InjectRepository(AlertRule)
    private readonly alertRuleRepo: Repository<AlertRule>,
    @InjectRepository(AlertEvent)
    private readonly alertEventRepo: Repository<AlertEvent>,
    private readonly dataSource: DataSource,
    private readonly configService: ConfigService,
    @InjectQueue(OFFLINE_ALERT_QUEUE)
    private readonly offlineQueue: Queue,
  ) {}

  async onModuleInit() {
    const host = this.configService.get<string>('REDIS_HOST', 'localhost');
    const port = this.configService.get<number>('REDIS_PORT', 6379);
    const password = this.configService.get<string>('REDIS_PASSWORD');
    const redisOpts = {
      host,
      port,
      password,
      retryStrategy: (times: number) => Math.min(times * 50, 2000),
    };

    this.publisher = new Redis(redisOpts);
    this.publisher.on('error', (err) =>
      this.logger.error('Redis publisher error:', err),
    );

    this.stateManager = new Redis(redisOpts);
    this.stateManager.on('error', (err) =>
      this.logger.error('Redis state manager error:', err),
    );

    this.subscriber = new Redis(redisOpts);
    this.subscriber.on('error', (err) =>
      this.logger.error('Redis subscriber error:', err),
    );

    // Initialize evaluators
    this.evaluators.set(AlertRuleType.SPEED, new SpeedEvaluator());
    this.evaluators.set(AlertRuleType.BATTERY, new BatteryEvaluator());
    this.evaluators.set(AlertRuleType.COOLANT, new CoolantEvaluator());
    this.evaluators.set(AlertRuleType.RPM, new RpmEvaluator());
    this.evaluators.set(AlertRuleType.FUEL_DROP, new FuelDropEvaluator(this.stateManager));
    this.evaluators.set(AlertRuleType.GEOFENCE, new GeofenceEvaluator());

    // Subscribe to telemetry and geofence channels
    await this.subscriber.subscribe(
      'telemetry:received',
      'geofence:entry',
      'geofence:exit',
    );

    this.subscriber.on('message', (channel, message) => {
      this.handleMessage(channel, message);
    });

    // Schedule offline check job (every 60 seconds)
    await this.offlineQueue.add(
      'check-offline',
      {},
      {
        repeat: { every: 60_000 },
        removeOnComplete: true,
        removeOnFail: false,
      },
    );

    this.logger.log(
      'AlertEngineService initialized - subscribed to telemetry:received, geofence:entry, geofence:exit',
    );
  }

  async onModuleDestroy() {
    if (this.subscriber) await this.subscriber.quit();
    if (this.publisher) await this.publisher.quit();
    if (this.stateManager) await this.stateManager.quit();
    this.logger.log('AlertEngineService destroyed');
  }

  private handleMessage(channel: string, message: string) {
    try {
      const data = JSON.parse(message);

      switch (channel) {
        case 'telemetry:received':
          this.processTelemetry(data as TelemetryReceivedEvent);
          break;
        case 'geofence:entry':
        case 'geofence:exit':
          this.processGeofenceEvent(data);
          break;
        default:
          this.logger.warn(`Unknown channel: ${channel}`);
      }
    } catch (error) {
      this.logger.error(`Error parsing message from ${channel}:`, error);
    }
  }

  async processTelemetry(event: TelemetryReceivedEvent): Promise<void> {
    try {
      const deviceId = Number(event.device_id);
      const vehicleInfo = await this.getVehicleInfo(deviceId);
      if (!vehicleInfo) {
        return;
      }

      const { vehicleId, operationId } = vehicleInfo;

      // Load active rules for this operation (excluding OFFLINE and GEOFENCE)
      const rules = await this.getActiveRules(operationId, [
        AlertRuleType.SPEED,
        AlertRuleType.BATTERY,
        AlertRuleType.COOLANT,
        AlertRuleType.RPM,
        AlertRuleType.FUEL_DROP,
      ]);

      const context: EvaluationContext = {
        telemetry: event,
        vehicleId,
        deviceId,
      };

      for (const rule of rules) {
        await this.evaluateRule(rule, context);
      }
    } catch (error) {
      this.logger.error('Error processing telemetry for alert engine:', error);
    }
  }

  async processGeofenceEvent(event: GeofenceEventData): Promise<void> {
    try {
      const { vehicleId, deviceId } = event;

      // Get operationId from vehicle
      const vehicleInfo = await this.getVehicleInfoById(vehicleId);
      if (!vehicleInfo) {
        this.logger.warn(`Could not find operation for vehicle ${vehicleId}`);
        return;
      }

      const rules = await this.getActiveRules(vehicleInfo.operationId, [
        AlertRuleType.GEOFENCE,
      ]);

      const context: EvaluationContext = {
        geofenceEvent: event,
        vehicleId,
        deviceId,
      };

      for (const rule of rules) {
        await this.evaluateRule(rule, context);
      }
    } catch (error) {
      this.logger.error('Error processing geofence event for alert engine:', error);
    }
  }

  private async evaluateRule(
    rule: AlertRule,
    context: EvaluationContext,
  ): Promise<void> {
    // Check vehicle scope
    if (!this.isVehicleInScope(rule, context.vehicleId)) {
      this.logger.debug(
        `Rule ${rule.id}: vehicle ${context.vehicleId} not in scope, skipping`,
      );
      return;
    }

    // Check active hours
    if (!this.isWithinActiveHours(rule.activeHours, new Date())) {
      this.logger.debug(
        `Rule ${rule.id}: outside active hours, skipping`,
      );
      return;
    }

    // Check cooldown
    const inCooldown = await this.isInCooldown(rule.id, context.vehicleId);
    if (inCooldown) {
      this.logger.debug(
        `Rule ${rule.id}: vehicle ${context.vehicleId} in cooldown, skipping`,
      );
      return;
    }

    // Evaluate
    const evaluator = this.evaluators.get(rule.type);
    if (!evaluator) {
      this.logger.warn(`No evaluator found for rule type: ${rule.type}`);
      return;
    }

    const result = await evaluator.evaluate(rule, context);

    if (result.triggered) {
      await this.triggerAlert(rule, context, result.triggerValue ?? '');
    }
  }

  private async triggerAlert(
    rule: AlertRule,
    context: EvaluationContext,
    triggerValue: string,
  ): Promise<void> {
    // Build position from telemetry or geofence event
    const position = this.extractPosition(context);

    // Create AlertEvent
    const alertEvent = this.alertEventRepo.create({
      alertRuleId: rule.id,
      vehicleId: context.vehicleId,
      deviceId: context.deviceId,
      position: position
        ? {
            type: 'Point',
            coordinates: [position.lon, position.lat],
          }
        : { type: 'Point', coordinates: [0, 0] },
      triggeredAt: new Date(),
      triggerValue,
      status: AlertEventStatus.NEW,
    });

    await this.alertEventRepo.save(alertEvent);

    // Set cooldown
    await this.setCooldown(rule.id, context.vehicleId, rule.cooldownMin);

    // Publish alert:triggered event
    const alertPayload = {
      alertEventId: alertEvent.id,
      alertRuleId: rule.id,
      ruleType: rule.type,
      vehicleId: context.vehicleId,
      deviceId: context.deviceId,
      operationId: rule.operationId,
      triggerValue,
      triggeredAt: alertEvent.triggeredAt.toISOString(),
      channels: rule.channels,
    };

    await this.publisher.publish(
      'alert:triggered',
      JSON.stringify(alertPayload),
    );

    this.logger.log(
      `Alert TRIGGERED: rule ${rule.id} (${rule.type}) for vehicle ${context.vehicleId} - value: ${triggerValue}`,
    );
  }

  private extractPosition(
    context: EvaluationContext,
  ): { lat: number; lon: number } | null {
    if (context.geofenceEvent?.position) {
      return context.geofenceEvent.position;
    }
    if (context.telemetry) {
      const lat = context.telemetry.lat;
      const lon = context.telemetry.lon;
      if (lat != null && lon != null) {
        return { lat, lon };
      }
    }
    return null;
  }

  async getActiveRules(
    operationId: number,
    types: AlertRuleType[],
  ): Promise<AlertRule[]> {
    return this.alertRuleRepo
      .createQueryBuilder('rule')
      .where('rule.operation_id = :operationId', { operationId })
      .andWhere('rule.status = :status', { status: AlertRuleStatus.ACTIVE })
      .andWhere('rule.type IN (:...types)', { types })
      .getMany();
  }

  private isVehicleInScope(rule: AlertRule, vehicleId: number): boolean {
    if (rule.vehicleScope === AlertVehicleScope.ALL) {
      return true;
    }
    if (rule.vehicleIds && rule.vehicleIds.length > 0) {
      return rule.vehicleIds.includes(vehicleId);
    }
    return false;
  }

  isWithinActiveHours(
    activeHours: Record<string, unknown> | null,
    now: Date,
  ): boolean {
    if (!activeHours) {
      return true;
    }

    const daysOfWeek = [
      'sunday',
      'monday',
      'tuesday',
      'wednesday',
      'thursday',
      'friday',
      'saturday',
    ];
    const dayName = daysOfWeek[now.getDay()];
    const dayConfig = activeHours[dayName] as
      | { start: string; end: string }
      | undefined;

    if (!dayConfig) {
      return false;
    }

    const timeOfDay = now.getHours() * 100 + now.getMinutes();
    const [startHour, startMin] = dayConfig.start.split(':').map(Number);
    const [endHour, endMin] = dayConfig.end.split(':').map(Number);
    const startTime = startHour * 100 + startMin;
    const endTime = endHour * 100 + endMin;

    if (endTime < startTime) {
      // Crosses midnight
      return timeOfDay >= startTime || timeOfDay < endTime;
    }

    return timeOfDay >= startTime && timeOfDay < endTime;
  }

  private async isInCooldown(
    ruleId: number,
    vehicleId: number,
  ): Promise<boolean> {
    const key = `alert:${ruleId}:${vehicleId}:last`;
    const exists = await this.stateManager.exists(key);
    return exists === 1;
  }

  private async setCooldown(
    ruleId: number,
    vehicleId: number,
    cooldownMin: number,
  ): Promise<void> {
    if (cooldownMin <= 0) return;
    const key = `alert:${ruleId}:${vehicleId}:last`;
    const ttl = cooldownMin * 60;
    await this.stateManager.setex(key, ttl, String(Date.now()));
  }

  private async getVehicleInfo(deviceId: number): Promise<VehicleInfo | null> {
    const cached = this.vehicleCache.get(deviceId);
    if (cached && Date.now() - cached.timestamp < this.VEHICLE_CACHE_TTL) {
      return cached;
    }

    try {
      const result = await this.dataSource.query(
        `SELECT v.id as vehicle_id, v.operation_id
         FROM vehicles v
         WHERE v.current_device_id = $1
         LIMIT 1`,
        [deviceId],
      );

      if (!result[0]) return null;

      const info: VehicleInfo = {
        vehicleId: result[0].vehicle_id,
        operationId: result[0].operation_id,
        timestamp: Date.now(),
      };

      this.vehicleCache.set(deviceId, info);
      return info;
    } catch (error) {
      this.logger.error(
        `Error retrieving vehicle info for device ${deviceId}:`,
        error,
      );
      return null;
    }
  }

  private async getVehicleInfoById(
    vehicleId: number,
  ): Promise<{ operationId: number } | null> {
    try {
      const result = await this.dataSource.query(
        `SELECT operation_id FROM vehicles WHERE id = $1 LIMIT 1`,
        [vehicleId],
      );
      if (!result[0]) return null;
      return { operationId: result[0].operation_id };
    } catch (error) {
      this.logger.error(
        `Error retrieving operation for vehicle ${vehicleId}:`,
        error,
      );
      return null;
    }
  }
}
