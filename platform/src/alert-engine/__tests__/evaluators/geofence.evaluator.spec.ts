import { GeofenceEvaluator } from '../../evaluators/geofence.evaluator';
import { AlertRuleType } from '../../../entities/alert-rule.entity';
import { EvaluationContext, GeofenceEventData } from '../../evaluators/base.evaluator';

describe('GeofenceEvaluator', () => {
  let evaluator: GeofenceEvaluator;

  const makeContext = (event: GeofenceEventData): EvaluationContext => ({
    geofenceEvent: event,
    vehicleId: event.vehicleId,
    deviceId: event.deviceId,
  });

  const baseEvent: GeofenceEventData = {
    geofenceId: 5,
    geofenceName: 'Mina Central',
    vehicleId: 1,
    deviceId: 1,
    eventType: 'ENTRY',
    position: { lat: -23.5, lon: -46.6 },
    triggeredAt: new Date().toISOString(),
  };

  beforeEach(() => {
    evaluator = new GeofenceEvaluator();
  });

  it('should have type GEOFENCE', () => {
    expect(evaluator.type).toBe(AlertRuleType.GEOFENCE);
  });

  it('should trigger on ENTRY when triggerOn is entry', async () => {
    const rule = { params: { geofenceIds: [5], triggerOn: 'entry' } } as any;
    const context = makeContext({ ...baseEvent, eventType: 'ENTRY' });

    const result = await evaluator.evaluate(rule, context);
    expect(result.triggered).toBe(true);
    expect(result.triggerValue).toBe('ENTRY:Mina Central');
  });

  it('should trigger on EXIT when triggerOn is exit', async () => {
    const rule = { params: { geofenceIds: [5], triggerOn: 'exit' } } as any;
    const context = makeContext({ ...baseEvent, eventType: 'EXIT' });

    const result = await evaluator.evaluate(rule, context);
    expect(result.triggered).toBe(true);
    expect(result.triggerValue).toBe('EXIT:Mina Central');
  });

  it('should trigger on both ENTRY and EXIT when triggerOn is both', async () => {
    const rule = { params: { geofenceIds: [5], triggerOn: 'both' } } as any;

    const entryResult = await evaluator.evaluate(
      rule,
      makeContext({ ...baseEvent, eventType: 'ENTRY' }),
    );
    expect(entryResult.triggered).toBe(true);

    const exitResult = await evaluator.evaluate(
      rule,
      makeContext({ ...baseEvent, eventType: 'EXIT' }),
    );
    expect(exitResult.triggered).toBe(true);
  });

  it('should not trigger on EXIT when triggerOn is entry', async () => {
    const rule = { params: { geofenceIds: [5], triggerOn: 'entry' } } as any;
    const context = makeContext({ ...baseEvent, eventType: 'EXIT' });

    const result = await evaluator.evaluate(rule, context);
    expect(result.triggered).toBe(false);
  });

  it('should not trigger on ENTRY when triggerOn is exit', async () => {
    const rule = { params: { geofenceIds: [5], triggerOn: 'exit' } } as any;
    const context = makeContext({ ...baseEvent, eventType: 'ENTRY' });

    const result = await evaluator.evaluate(rule, context);
    expect(result.triggered).toBe(false);
  });

  it('should not trigger when geofenceId does not match', async () => {
    const rule = { params: { geofenceIds: [99], triggerOn: 'both' } } as any;
    const context = makeContext({ ...baseEvent, geofenceId: 5 });

    const result = await evaluator.evaluate(rule, context);
    expect(result.triggered).toBe(false);
  });

  it('should trigger when geofenceIds is empty (any geofence)', async () => {
    const rule = { params: { triggerOn: 'both' } } as any;
    const context = makeContext(baseEvent);

    const result = await evaluator.evaluate(rule, context);
    expect(result.triggered).toBe(true);
  });

  it('should default triggerOn to both when not specified', async () => {
    const rule = { params: { geofenceIds: [5] } } as any;
    const context = makeContext({ ...baseEvent, eventType: 'EXIT' });

    const result = await evaluator.evaluate(rule, context);
    expect(result.triggered).toBe(true);
  });

  it('should not trigger when geofenceEvent is missing', async () => {
    const rule = { params: { geofenceIds: [5] } } as any;
    const context: EvaluationContext = {
      vehicleId: 1,
      deviceId: 1,
    };

    const result = await evaluator.evaluate(rule, context);
    expect(result.triggered).toBe(false);
  });
});
