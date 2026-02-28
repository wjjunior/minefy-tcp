import { SpeedEvaluator } from '../../evaluators/speed.evaluator';
import { AlertRuleType } from '../../../entities/alert-rule.entity';
import { EvaluationContext } from '../../evaluators/base.evaluator';
import { TelemetryReceivedEvent } from '../../../websocket/dto/telemetry-events.dto';

describe('SpeedEvaluator', () => {
  let evaluator: SpeedEvaluator;

  beforeEach(() => {
    evaluator = new SpeedEvaluator();
  });

  it('should have type SPEED', () => {
    expect(evaluator.type).toBe(AlertRuleType.SPEED);
  });

  it('should trigger when speed exceeds maxSpeed', async () => {
    const rule = { params: { maxSpeed: 80 } } as any;
    const context: EvaluationContext = {
      telemetry: { device_id: '1', timestamp: '', lat: 0, lon: 0, speed: 95, satellites: 8 } as TelemetryReceivedEvent,
      vehicleId: 1,
      deviceId: 1,
    };

    const result = await evaluator.evaluate(rule, context);
    expect(result.triggered).toBe(true);
    expect(result.triggerValue).toBe('95km/h');
  });

  it('should not trigger when speed is below maxSpeed', async () => {
    const rule = { params: { maxSpeed: 80 } } as any;
    const context: EvaluationContext = {
      telemetry: { device_id: '1', timestamp: '', lat: 0, lon: 0, speed: 60, satellites: 8 } as TelemetryReceivedEvent,
      vehicleId: 1,
      deviceId: 1,
    };

    const result = await evaluator.evaluate(rule, context);
    expect(result.triggered).toBe(false);
  });

  it('should not trigger when speed equals maxSpeed', async () => {
    const rule = { params: { maxSpeed: 80 } } as any;
    const context: EvaluationContext = {
      telemetry: { device_id: '1', timestamp: '', lat: 0, lon: 0, speed: 80, satellites: 8 } as TelemetryReceivedEvent,
      vehicleId: 1,
      deviceId: 1,
    };

    const result = await evaluator.evaluate(rule, context);
    expect(result.triggered).toBe(false);
  });

  it('should not trigger when speed is null', async () => {
    const rule = { params: { maxSpeed: 80 } } as any;
    const context: EvaluationContext = {
      telemetry: { device_id: '1', timestamp: '', lat: 0, lon: 0, satellites: 8 } as TelemetryReceivedEvent,
      vehicleId: 1,
      deviceId: 1,
    };

    // speed is not set in this telemetry
    (context.telemetry as any).speed = undefined;

    const result = await evaluator.evaluate(rule, context);
    expect(result.triggered).toBe(false);
  });

  it('should not trigger when maxSpeed param is missing', async () => {
    const rule = { params: {} } as any;
    const context: EvaluationContext = {
      telemetry: { device_id: '1', timestamp: '', lat: 0, lon: 0, speed: 95, satellites: 8 } as TelemetryReceivedEvent,
      vehicleId: 1,
      deviceId: 1,
    };

    const result = await evaluator.evaluate(rule, context);
    expect(result.triggered).toBe(false);
  });
});
