import { RpmEvaluator } from '../../evaluators/rpm.evaluator';
import { AlertRuleType } from '../../../entities/alert-rule.entity';
import { EvaluationContext } from '../../evaluators/base.evaluator';
import { TelemetryReceivedEvent } from '../../../websocket/dto/telemetry-events.dto';

describe('RpmEvaluator', () => {
  let evaluator: RpmEvaluator;

  beforeEach(() => {
    evaluator = new RpmEvaluator();
  });

  it('should have type RPM', () => {
    expect(evaluator.type).toBe(AlertRuleType.RPM);
  });

  it('should trigger when RPM exceeds maxRpm', async () => {
    const rule = { params: { maxRpm: 3000 } } as any;
    const context: EvaluationContext = {
      telemetry: { device_id: '1', timestamp: '', lat: 0, lon: 0, speed: 0, satellites: 8, rpm: 3500 } as TelemetryReceivedEvent,
      vehicleId: 1,
      deviceId: 1,
    };

    const result = await evaluator.evaluate(rule, context);
    expect(result.triggered).toBe(true);
    expect(result.triggerValue).toBe('3500rpm');
  });

  it('should not trigger when RPM is below maxRpm', async () => {
    const rule = { params: { maxRpm: 3000 } } as any;
    const context: EvaluationContext = {
      telemetry: { device_id: '1', timestamp: '', lat: 0, lon: 0, speed: 0, satellites: 8, rpm: 2000 } as TelemetryReceivedEvent,
      vehicleId: 1,
      deviceId: 1,
    };

    const result = await evaluator.evaluate(rule, context);
    expect(result.triggered).toBe(false);
  });

  it('should not trigger when RPM equals maxRpm', async () => {
    const rule = { params: { maxRpm: 3000 } } as any;
    const context: EvaluationContext = {
      telemetry: { device_id: '1', timestamp: '', lat: 0, lon: 0, speed: 0, satellites: 8, rpm: 3000 } as TelemetryReceivedEvent,
      vehicleId: 1,
      deviceId: 1,
    };

    const result = await evaluator.evaluate(rule, context);
    expect(result.triggered).toBe(false);
  });

  it('should not trigger when RPM is not present', async () => {
    const rule = { params: { maxRpm: 3000 } } as any;
    const context: EvaluationContext = {
      telemetry: { device_id: '1', timestamp: '', lat: 0, lon: 0, speed: 0, satellites: 8 } as TelemetryReceivedEvent,
      vehicleId: 1,
      deviceId: 1,
    };

    const result = await evaluator.evaluate(rule, context);
    expect(result.triggered).toBe(false);
  });

  it('should not trigger when maxRpm param is missing', async () => {
    const rule = { params: {} } as any;
    const context: EvaluationContext = {
      telemetry: { device_id: '1', timestamp: '', lat: 0, lon: 0, speed: 0, satellites: 8, rpm: 3500 } as TelemetryReceivedEvent,
      vehicleId: 1,
      deviceId: 1,
    };

    const result = await evaluator.evaluate(rule, context);
    expect(result.triggered).toBe(false);
  });
});
