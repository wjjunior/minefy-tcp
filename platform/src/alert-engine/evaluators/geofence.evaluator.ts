import { AlertRule, AlertRuleType } from '../../entities/alert-rule.entity';
import { BaseEvaluator, EvaluationContext, EvaluationResult } from './base.evaluator';

interface GeofenceAlertParams {
  geofenceIds?: number[];
  triggerOn?: 'entry' | 'exit' | 'both';
}

export class GeofenceEvaluator extends BaseEvaluator {
  readonly type = AlertRuleType.GEOFENCE;

  async evaluate(
    rule: AlertRule,
    context: EvaluationContext,
  ): Promise<EvaluationResult> {
    const event = context.geofenceEvent;
    if (!event) {
      return { triggered: false };
    }

    const params = rule.params as GeofenceAlertParams;
    const triggerOn = params.triggerOn ?? 'both';

    // Check if geofence matches the rule's configured geofences
    if (params.geofenceIds?.length) {
      if (!params.geofenceIds.includes(event.geofenceId)) {
        return { triggered: false };
      }
    }

    // Check if event type matches trigger configuration
    const eventLower = event.eventType.toLowerCase();
    if (triggerOn !== 'both' && triggerOn !== eventLower) {
      return { triggered: false };
    }

    return {
      triggered: true,
      triggerValue: `${event.eventType}:${event.geofenceName}`,
    };
  }
}
