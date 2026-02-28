import { BatteryEvaluator } from '../../evaluators/battery.evaluator';
import { AlertRuleType } from '../../../entities/alert-rule.entity';
import { EvaluationContext } from '../../evaluators/base.evaluator';

describe('BatteryEvaluator', () => {
  let evaluator: BatteryEvaluator;

  beforeEach(() => {
    evaluator = new BatteryEvaluator();
  });

  it('should have type BATTERY', () => {
    expect(evaluator.type).toBe(AlertRuleType.BATTERY);
  });

  it('should trigger when battery voltage is below minVoltage', async () => {
    const rule = { params: { minVoltage: 11.5 } } as any;
    const context: EvaluationContext = {
      telemetry: { device_id: '1', timestamp: '', lat: 0, lon: 0, speed: 0, satellites: 8, battery_voltage: 10.8 } as any,
      vehicleId: 1,
      deviceId: 1,
    };

    const result = await evaluator.evaluate(rule, context);
    expect(result.triggered).toBe(true);
    expect(result.triggerValue).toBe('10.8V');
  });

  it('should not trigger when battery voltage is above minVoltage', async () => {
    const rule = { params: { minVoltage: 11.5 } } as any;
    const context: EvaluationContext = {
      telemetry: { device_id: '1', timestamp: '', lat: 0, lon: 0, speed: 0, satellites: 8, battery_voltage: 12.6 } as any,
      vehicleId: 1,
      deviceId: 1,
    };

    const result = await evaluator.evaluate(rule, context);
    expect(result.triggered).toBe(false);
  });

  it('should not trigger when battery voltage equals minVoltage', async () => {
    const rule = { params: { minVoltage: 11.5 } } as any;
    const context: EvaluationContext = {
      telemetry: { device_id: '1', timestamp: '', lat: 0, lon: 0, speed: 0, satellites: 8, battery_voltage: 11.5 } as any,
      vehicleId: 1,
      deviceId: 1,
    };

    const result = await evaluator.evaluate(rule, context);
    expect(result.triggered).toBe(false);
  });

  it('should handle camelCase field name (batteryVoltage)', async () => {
    const rule = { params: { minVoltage: 11.5 } } as any;
    const context: EvaluationContext = {
      telemetry: { device_id: '1', timestamp: '', lat: 0, lon: 0, speed: 0, satellites: 8, batteryVoltage: 10.2 } as any,
      vehicleId: 1,
      deviceId: 1,
    };

    const result = await evaluator.evaluate(rule, context);
    expect(result.triggered).toBe(true);
    expect(result.triggerValue).toBe('10.2V');
  });

  it('should not trigger when battery voltage is not present', async () => {
    const rule = { params: { minVoltage: 11.5 } } as any;
    const context: EvaluationContext = {
      telemetry: { device_id: '1', timestamp: '', lat: 0, lon: 0, speed: 0, satellites: 8 } as any,
      vehicleId: 1,
      deviceId: 1,
    };

    const result = await evaluator.evaluate(rule, context);
    expect(result.triggered).toBe(false);
  });
});
