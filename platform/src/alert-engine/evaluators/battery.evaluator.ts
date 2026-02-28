import { AlertRule, AlertRuleType } from '../../entities/alert-rule.entity';
import { BaseEvaluator, EvaluationContext, EvaluationResult } from './base.evaluator';

export class BatteryEvaluator extends BaseEvaluator {
  readonly type = AlertRuleType.BATTERY;

  async evaluate(
    rule: AlertRule,
    context: EvaluationContext,
  ): Promise<EvaluationResult> {
    const telemetry = context.telemetry as Record<string, unknown> | undefined;
    const batteryVoltage =
      (telemetry?.battery_voltage as number) ??
      (telemetry?.batteryVoltage as number);
    const minVoltage = (rule.params as { minVoltage?: number }).minVoltage;

    if (batteryVoltage == null || minVoltage == null) {
      return { triggered: false };
    }

    if (batteryVoltage < minVoltage) {
      return { triggered: true, triggerValue: `${batteryVoltage}V` };
    }

    return { triggered: false };
  }
}
