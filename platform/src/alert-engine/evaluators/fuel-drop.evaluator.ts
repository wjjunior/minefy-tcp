import Redis from 'ioredis';
import { AlertRule, AlertRuleType } from '../../entities/alert-rule.entity';
import { BaseEvaluator, EvaluationContext, EvaluationResult } from './base.evaluator';

interface FuelDropParams {
  dropThreshold: number;
  windowMinutes?: number;
}

export class FuelDropEvaluator extends BaseEvaluator {
  readonly type = AlertRuleType.FUEL_DROP;

  constructor(private readonly stateManager: Redis) {
    super();
  }

  async evaluate(
    rule: AlertRule,
    context: EvaluationContext,
  ): Promise<EvaluationResult> {
    const telemetry = context.telemetry as Record<string, unknown> | undefined;
    const fuelLevel =
      (telemetry?.fuel as number) ??
      (telemetry?.fuel_level as number) ??
      (telemetry?.fuelLevel as number);

    if (fuelLevel == null) {
      return { triggered: false };
    }

    const params = rule.params as unknown as FuelDropParams;
    if (!params.dropThreshold) {
      return { triggered: false };
    }

    const windowMinutes = params.windowMinutes ?? 30;
    const key = `alert:fuel:${context.vehicleId}:rule:${rule.id}:max`;
    const ttl = windowMinutes * 60;

    const storedMax = await this.stateManager.get(key);

    if (storedMax == null) {
      await this.stateManager.setex(key, ttl, String(fuelLevel));
      return { triggered: false };
    }

    const maxFuel = parseFloat(storedMax);

    // Update max if current is higher
    if (fuelLevel > maxFuel) {
      await this.stateManager.setex(key, ttl, String(fuelLevel));
      return { triggered: false };
    }

    const drop = maxFuel - fuelLevel;
    if (drop >= params.dropThreshold) {
      // Reset tracking after trigger
      await this.stateManager.setex(key, ttl, String(fuelLevel));
      return { triggered: true, triggerValue: `drop:${drop.toFixed(1)}L` };
    }

    return { triggered: false };
  }
}
