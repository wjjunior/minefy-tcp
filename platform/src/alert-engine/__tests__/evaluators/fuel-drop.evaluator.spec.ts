import { FuelDropEvaluator } from '../../evaluators/fuel-drop.evaluator';
import { AlertRuleType } from '../../../entities/alert-rule.entity';
import { AlertRule } from '../../../entities/alert-rule.entity';
import { EvaluationContext } from '../../evaluators/base.evaluator';
import type Redis from 'ioredis';

describe('FuelDropEvaluator', () => {
  let evaluator: FuelDropEvaluator;
  let mockRedis: jest.Mocked<Pick<Redis, 'get' | 'setex'>>;

  beforeEach(() => {
    mockRedis = {
      get: jest.fn(),
      setex: jest.fn(),
    } as jest.Mocked<Pick<Redis, 'get' | 'setex'>>;
    evaluator = new FuelDropEvaluator(mockRedis as unknown as Redis);
  });

  it('should have type FUEL_DROP', () => {
    expect(evaluator.type).toBe(AlertRuleType.FUEL_DROP);
  });

  it('should store initial fuel level and not trigger', async () => {
    mockRedis.get.mockResolvedValue(null);
    mockRedis.setex.mockResolvedValue('OK');

    const rule = { id: 1, params: { dropThreshold: 10, windowMinutes: 30 } } as any;
    const context: EvaluationContext = {
      telemetry: { device_id: '1', timestamp: '', lat: 0, lon: 0, speed: 0, satellites: 8, fuel: 80 } as any,
      vehicleId: 10,
      deviceId: 1,
    };

    const result = await evaluator.evaluate(rule, context);
    expect(result.triggered).toBe(false);
    expect(mockRedis.setex).toHaveBeenCalledWith(
      'alert:fuel:10:rule:1:max',
      1800,
      '80',
    );
  });

  it('should trigger when fuel drop exceeds threshold', async () => {
    mockRedis.get.mockResolvedValue('80');
    mockRedis.setex.mockResolvedValue('OK');

    const rule = { id: 1, params: { dropThreshold: 10, windowMinutes: 30 } } as any;
    const context: EvaluationContext = {
      telemetry: { device_id: '1', timestamp: '', lat: 0, lon: 0, speed: 0, satellites: 8, fuel: 65 } as any,
      vehicleId: 10,
      deviceId: 1,
    };

    const result = await evaluator.evaluate(rule, context);
    expect(result.triggered).toBe(true);
    expect(result.triggerValue).toBe('drop:15.0L');
  });

  it('should not trigger when fuel drop is below threshold', async () => {
    mockRedis.get.mockResolvedValue('80');

    const rule = { id: 1, params: { dropThreshold: 10, windowMinutes: 30 } } as any;
    const context: EvaluationContext = {
      telemetry: { device_id: '1', timestamp: '', lat: 0, lon: 0, speed: 0, satellites: 8, fuel: 75 } as any,
      vehicleId: 10,
      deviceId: 1,
    };

    const result = await evaluator.evaluate(rule, context);
    expect(result.triggered).toBe(false);
  });

  it('should update max when fuel level increases', async () => {
    mockRedis.get.mockResolvedValue('80');
    mockRedis.setex.mockResolvedValue('OK');

    const rule = { id: 1, params: { dropThreshold: 10, windowMinutes: 30 } } as any;
    const context: EvaluationContext = {
      telemetry: { device_id: '1', timestamp: '', lat: 0, lon: 0, speed: 0, satellites: 8, fuel: 90 } as any,
      vehicleId: 10,
      deviceId: 1,
    };

    const result = await evaluator.evaluate(rule, context);
    expect(result.triggered).toBe(false);
    expect(mockRedis.setex).toHaveBeenCalledWith(
      'alert:fuel:10:rule:1:max',
      1800,
      '90',
    );
  });

  it('should use default windowMinutes of 30 when not specified', async () => {
    mockRedis.get.mockResolvedValue(null);
    mockRedis.setex.mockResolvedValue('OK');

    const rule = { id: 1, params: { dropThreshold: 10 } } as any;
    const context: EvaluationContext = {
      telemetry: { device_id: '1', timestamp: '', lat: 0, lon: 0, speed: 0, satellites: 8, fuel: 80 } as any,
      vehicleId: 10,
      deviceId: 1,
    };

    await evaluator.evaluate(rule, context);
    expect(mockRedis.setex).toHaveBeenCalledWith(
      'alert:fuel:10:rule:1:max',
      1800, // 30 * 60
      '80',
    );
  });

  it('should not trigger when fuel data is missing', async () => {
    const rule = { id: 1, params: { dropThreshold: 10 } } as any;
    const context: EvaluationContext = {
      telemetry: { device_id: '1', timestamp: '', lat: 0, lon: 0, speed: 0, satellites: 8 } as any,
      vehicleId: 10,
      deviceId: 1,
    };

    const result = await evaluator.evaluate(rule, context);
    expect(result.triggered).toBe(false);
  });

  it('should not trigger when dropThreshold is missing', async () => {
    const rule = { id: 1, params: {} } as any;
    const context: EvaluationContext = {
      telemetry: { device_id: '1', timestamp: '', lat: 0, lon: 0, speed: 0, satellites: 8, fuel: 80 } as any,
      vehicleId: 10,
      deviceId: 1,
    };

    const result = await evaluator.evaluate(rule, context);
    expect(result.triggered).toBe(false);
  });

  it('should handle fuel_level field name', async () => {
    mockRedis.get.mockResolvedValue('80');
    mockRedis.setex.mockResolvedValue('OK');

    const rule = { id: 1, params: { dropThreshold: 10, windowMinutes: 30 } } as any;
    const context: EvaluationContext = {
      telemetry: { device_id: '1', timestamp: '', lat: 0, lon: 0, speed: 0, satellites: 8, fuel_level: 65 } as any,
      vehicleId: 10,
      deviceId: 1,
    };

    const result = await evaluator.evaluate(rule, context);
    expect(result.triggered).toBe(true);
    expect(result.triggerValue).toBe('drop:15.0L');
  });
});
