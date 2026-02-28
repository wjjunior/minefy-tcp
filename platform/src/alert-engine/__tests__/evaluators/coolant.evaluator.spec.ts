import { CoolantEvaluator } from '../../evaluators/coolant.evaluator';
import { AlertRuleType } from '../../../entities/alert-rule.entity';
import { EvaluationContext } from '../../evaluators/base.evaluator';

describe('CoolantEvaluator', () => {
  let evaluator: CoolantEvaluator;

  beforeEach(() => {
    evaluator = new CoolantEvaluator();
  });

  it('should have type COOLANT', () => {
    expect(evaluator.type).toBe(AlertRuleType.COOLANT);
  });

  it('should trigger when coolant temp exceeds maxTemp', async () => {
    const rule = { params: { maxTemp: 100 } } as any;
    const context: EvaluationContext = {
      telemetry: { device_id: '1', timestamp: '', lat: 0, lon: 0, speed: 0, satellites: 8, coolant_temp: 115 } as any,
      vehicleId: 1,
      deviceId: 1,
    };

    const result = await evaluator.evaluate(rule, context);
    expect(result.triggered).toBe(true);
    expect(result.triggerValue).toBe('115°C');
  });

  it('should not trigger when coolant temp is below maxTemp', async () => {
    const rule = { params: { maxTemp: 100 } } as any;
    const context: EvaluationContext = {
      telemetry: { device_id: '1', timestamp: '', lat: 0, lon: 0, speed: 0, satellites: 8, coolant_temp: 85 } as any,
      vehicleId: 1,
      deviceId: 1,
    };

    const result = await evaluator.evaluate(rule, context);
    expect(result.triggered).toBe(false);
  });

  it('should not trigger when coolant temp equals maxTemp', async () => {
    const rule = { params: { maxTemp: 100 } } as any;
    const context: EvaluationContext = {
      telemetry: { device_id: '1', timestamp: '', lat: 0, lon: 0, speed: 0, satellites: 8, coolant_temp: 100 } as any,
      vehicleId: 1,
      deviceId: 1,
    };

    const result = await evaluator.evaluate(rule, context);
    expect(result.triggered).toBe(false);
  });

  it('should handle camelCase field name (coolantTemp)', async () => {
    const rule = { params: { maxTemp: 100 } } as any;
    const context: EvaluationContext = {
      telemetry: { device_id: '1', timestamp: '', lat: 0, lon: 0, speed: 0, satellites: 8, coolantTemp: 120 } as any,
      vehicleId: 1,
      deviceId: 1,
    };

    const result = await evaluator.evaluate(rule, context);
    expect(result.triggered).toBe(true);
    expect(result.triggerValue).toBe('120°C');
  });

  it('should not trigger when coolant temp is not present', async () => {
    const rule = { params: { maxTemp: 100 } } as any;
    const context: EvaluationContext = {
      telemetry: { device_id: '1', timestamp: '', lat: 0, lon: 0, speed: 0, satellites: 8 } as any,
      vehicleId: 1,
      deviceId: 1,
    };

    const result = await evaluator.evaluate(rule, context);
    expect(result.triggered).toBe(false);
  });
});
