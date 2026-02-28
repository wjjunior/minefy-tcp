import { AlertRule, AlertRuleType } from '../../entities/alert-rule.entity';
import { TelemetryReceivedEvent } from '../../websocket/dto/telemetry-events.dto';

export interface EvaluationContext {
  telemetry?: TelemetryReceivedEvent;
  geofenceEvent?: GeofenceEventData;
  vehicleId: number;
  deviceId: number;
}

export interface GeofenceEventData {
  geofenceId: number;
  geofenceName: string;
  vehicleId: number;
  deviceId: number;
  eventType: 'ENTRY' | 'EXIT';
  position: { lat: number; lon: number };
  triggeredAt: string;
}

export interface EvaluationResult {
  triggered: boolean;
  triggerValue?: string;
}

export abstract class BaseEvaluator {
  abstract readonly type: AlertRuleType;
  abstract evaluate(
    rule: AlertRule,
    context: EvaluationContext,
  ): Promise<EvaluationResult>;
}
