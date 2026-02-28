import { AlertRule, AlertRuleType } from '../../entities/alert-rule.entity';
import { BaseEvaluator, EvaluationContext, EvaluationResult } from './base.evaluator';

export class SpeedEvaluator extends BaseEvaluator {
  readonly type = AlertRuleType.SPEED;

  async evaluate(
    rule: AlertRule,
    context: EvaluationContext,
  ): Promise<EvaluationResult> {
    const speed = context.telemetry?.speed;
    const maxSpeed = (rule.params as { maxSpeed?: number }).maxSpeed;

    if (speed == null || maxSpeed == null) {
      return { triggered: false };
    }

    if (speed > maxSpeed) {
      return { triggered: true, triggerValue: `${speed}km/h` };
    }

    return { triggered: false };
  }
}
