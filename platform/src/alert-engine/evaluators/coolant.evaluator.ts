import { AlertRule, AlertRuleType } from '../../entities/alert-rule.entity';
import { BaseEvaluator, EvaluationContext, EvaluationResult } from './base.evaluator';

export class CoolantEvaluator extends BaseEvaluator {
  readonly type = AlertRuleType.COOLANT;

  async evaluate(
    rule: AlertRule,
    context: EvaluationContext,
  ): Promise<EvaluationResult> {
    const telemetry = context.telemetry as Record<string, unknown> | undefined;
    const coolantTemp =
      (telemetry?.coolant_temp as number) ??
      (telemetry?.coolantTemp as number);
    const maxTemp = (rule.params as { maxTemp?: number }).maxTemp;

    if (coolantTemp == null || maxTemp == null) {
      return { triggered: false };
    }

    if (coolantTemp > maxTemp) {
      return { triggered: true, triggerValue: `${coolantTemp}°C` };
    }

    return { triggered: false };
  }
}
