import { AlertRule, AlertRuleType } from '../../entities/alert-rule.entity';
import { BaseEvaluator, EvaluationContext, EvaluationResult } from './base.evaluator';

export class RpmEvaluator extends BaseEvaluator {
  readonly type = AlertRuleType.RPM;

  async evaluate(
    rule: AlertRule,
    context: EvaluationContext,
  ): Promise<EvaluationResult> {
    const rpm = context.telemetry?.rpm;
    const maxRpm = (rule.params as { maxRpm?: number }).maxRpm;

    if (rpm == null || maxRpm == null) {
      return { triggered: false };
    }

    if (rpm > maxRpm) {
      return { triggered: true, triggerValue: `${rpm}rpm` };
    }

    return { triggered: false };
  }
}
