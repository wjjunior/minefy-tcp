import { Process, Processor } from '@nestjs/bull';
import { Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ConfigService } from '@nestjs/config';
import { DataSource, Repository } from 'typeorm';
import Redis from 'ioredis';
import { Job } from 'bull';
import {
  AlertRule,
  AlertRuleType,
  AlertRuleStatus,
  AlertVehicleScope,
} from '../entities/alert-rule.entity';
import { AlertEvent, AlertEventStatus } from '../entities/alert-event.entity';

interface OfflineParams {
  timeoutMinutes: number;
}

interface VehicleDevice {
  vehicleId: number;
  deviceId: number;
  operationId: number;
}

interface VehicleQueryResult {
  vehicle_id: number;
  device_id: number;
  operation_id: number;
}

export const OFFLINE_ALERT_QUEUE = 'offline-alert';

@Processor(OFFLINE_ALERT_QUEUE)
export class OfflineAlertProcessor {
  private readonly logger = new Logger(OfflineAlertProcessor.name);
  private stateManager!: Redis;
  private publisher!: Redis;

  constructor(
    @InjectRepository(AlertRule)
    private readonly alertRuleRepo: Repository<AlertRule>,
    @InjectRepository(AlertEvent)
    private readonly alertEventRepo: Repository<AlertEvent>,
    private readonly dataSource: DataSource,
    private readonly configService: ConfigService,
  ) {
    const host = this.configService.get<string>('REDIS_HOST', 'localhost');
    const port = this.configService.get<number>('REDIS_PORT', 6379);
    const password = this.configService.get<string>('REDIS_PASSWORD');

    this.stateManager = new Redis({ host, port, password });
    this.stateManager.on('error', (err) =>
      this.logger.error('Redis state manager error:', err),
    );

    this.publisher = new Redis({ host, port, password });
    this.publisher.on('error', (err) =>
      this.logger.error('Redis publisher error:', err),
    );
  }

  @Process('check-offline')
  async handleOfflineCheck(_job: Job): Promise<void> {
    this.logger.debug('Starting offline device check...');

    try {
      // Get all active OFFLINE rules
      const rules = await this.alertRuleRepo.find({
        where: {
          type: AlertRuleType.OFFLINE,
          status: AlertRuleStatus.ACTIVE,
        },
      });

      if (rules.length === 0) {
        this.logger.debug('No active offline rules found');
        return;
      }

      for (const rule of rules) {
        await this.checkRuleOfflineDevices(rule);
      }

      this.logger.debug(
        `Offline check completed - evaluated ${rules.length} rules`,
      );
    } catch (error) {
      this.logger.error('Error during offline check:', error);
    }
  }

  private async checkRuleOfflineDevices(rule: AlertRule): Promise<void> {
    const params = rule.params as unknown as OfflineParams;
    if (!params.timeoutMinutes || params.timeoutMinutes <= 0) {
      this.logger.warn(`Rule ${rule.id}: invalid timeoutMinutes, skipping`);
      return;
    }

    // Check active hours
    if (rule.activeHours) {
      const now = new Date();
      const daysOfWeek = [
        'sunday', 'monday', 'tuesday', 'wednesday',
        'thursday', 'friday', 'saturday',
      ];
      const dayName = daysOfWeek[now.getDay()];
      const dayConfig = rule.activeHours[dayName] as
        | { start: string; end: string }
        | undefined;

      if (!dayConfig) return;

      const timeOfDay = now.getHours() * 100 + now.getMinutes();
      const [startHour, startMin] = dayConfig.start.split(':').map(Number);
      const [endHour, endMin] = dayConfig.end.split(':').map(Number);
      const startTime = startHour * 100 + startMin;
      const endTime = endHour * 100 + endMin;

      const withinHours =
        endTime < startTime
          ? timeOfDay >= startTime || timeOfDay < endTime
          : timeOfDay >= startTime && timeOfDay < endTime;

      if (!withinHours) {
        this.logger.debug(`Rule ${rule.id}: outside active hours, skipping`);
        return;
      }
    }

    // Get vehicles in scope for this rule's operation
    const vehicles = await this.getVehiclesInScope(rule);

    const thresholdDate = new Date(
      Date.now() - params.timeoutMinutes * 60 * 1000,
    );

    for (const vehicle of vehicles) {
      await this.checkVehicleOffline(rule, vehicle, thresholdDate);
    }
  }

  private async checkVehicleOffline(
    rule: AlertRule,
    vehicle: VehicleDevice,
    thresholdDate: Date,
  ): Promise<void> {
    try {
      // Check cooldown
      const cooldownKey = `alert:${rule.id}:${vehicle.vehicleId}:last`;
      const inCooldown = await this.stateManager.exists(cooldownKey);
      if (inCooldown === 1) {
        return;
      }

      // Check last telemetry timestamp for this device
      const lastTelemetry = await this.dataSource.query(
        `SELECT timestamp FROM telemetries
         WHERE device_id = $1
         ORDER BY timestamp DESC
         LIMIT 1`,
        [vehicle.deviceId],
      );

      if (!lastTelemetry[0]) {
        return; // No telemetry at all, skip
      }

      const lastSeen = new Date(lastTelemetry[0].timestamp);
      if (lastSeen >= thresholdDate) {
        return; // Device is still online
      }

      const minutesOffline = Math.round(
        (Date.now() - lastSeen.getTime()) / 60000,
      );

      // Create alert event
      const alertEvent = this.alertEventRepo.create({
        alertRuleId: rule.id,
        vehicleId: vehicle.vehicleId,
        deviceId: vehicle.deviceId,
        position: { type: 'Point', coordinates: [0, 0] },
        triggeredAt: new Date(),
        triggerValue: `offline:${minutesOffline}min`,
        status: AlertEventStatus.NEW,
      });

      await this.alertEventRepo.save(alertEvent);

      // Set cooldown
      if (rule.cooldownMin > 0) {
        const ttl = rule.cooldownMin * 60;
        await this.stateManager.setex(cooldownKey, ttl, String(Date.now()));
      }

      // Publish alert:triggered
      const alertPayload = {
        alertEventId: alertEvent.id,
        alertRuleId: rule.id,
        ruleType: AlertRuleType.OFFLINE,
        vehicleId: vehicle.vehicleId,
        deviceId: vehicle.deviceId,
        operationId: rule.operationId,
        triggerValue: alertEvent.triggerValue,
        triggeredAt: alertEvent.triggeredAt.toISOString(),
        channels: rule.channels,
      };

      await this.publisher.publish(
        'alert:triggered',
        JSON.stringify(alertPayload),
      );

      this.logger.log(
        `Alert TRIGGERED: rule ${rule.id} (offline) - vehicle ${vehicle.vehicleId} offline for ${minutesOffline}min`,
      );
    } catch (error) {
      this.logger.error(
        `Error checking offline status for vehicle ${vehicle.vehicleId}:`,
        error,
      );
    }
  }

  private async getVehiclesInScope(
    rule: AlertRule,
  ): Promise<VehicleDevice[]> {
    try {
      if (rule.vehicleScope === AlertVehicleScope.SPECIFIC && rule.vehicleIds?.length) {
        const result = await this.dataSource.query(
          `SELECT v.id as vehicle_id, v.current_device_id as device_id, v.operation_id
           FROM vehicles v
           WHERE v.id = ANY($1) AND v.operation_id = $2 AND v.current_device_id IS NOT NULL`,
          [rule.vehicleIds, rule.operationId],
        );
        return result.map((r: VehicleQueryResult) => ({
          vehicleId: r.vehicle_id,
          deviceId: r.device_id,
          operationId: r.operation_id,
        }));
      }

      // ALL vehicles in the operation
      const result = await this.dataSource.query(
        `SELECT v.id as vehicle_id, v.current_device_id as device_id, v.operation_id
         FROM vehicles v
         WHERE v.operation_id = $1 AND v.current_device_id IS NOT NULL`,
        [rule.operationId],
      );
      return result.map((r: VehicleQueryResult) => ({
        vehicleId: r.vehicle_id,
        deviceId: r.device_id,
        operationId: r.operation_id,
      }));
    } catch (error) {
      this.logger.error(
        `Error getting vehicles in scope for rule ${rule.id}:`,
        error,
      );
      return [];
    }
  }
}
