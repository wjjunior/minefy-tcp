import { ErrorMetricsPlugin } from '../error-metrics.plugin';
import { ErrorCode } from '../../../common/errors';

describe('ErrorMetricsPlugin', () => {
  let plugin: ErrorMetricsPlugin;

  beforeEach(() => {
    plugin = new ErrorMetricsPlugin();
  });

  describe('getMetrics', () => {
    it('should start with all counters at zero', () => {
      const metrics = plugin.getMetrics();

      expect(metrics.total).toBe(0);
      expect(metrics[ErrorCode.VALIDATION_ERROR]).toBe(0);
      expect(metrics[ErrorCode.UNAUTHORIZED]).toBe(0);
      expect(metrics[ErrorCode.FORBIDDEN]).toBe(0);
      expect(metrics[ErrorCode.NOT_FOUND]).toBe(0);
      expect(metrics[ErrorCode.BUSINESS_ERROR]).toBe(0);
      expect(metrics[ErrorCode.INTERNAL_ERROR]).toBe(0);
      expect(metrics.unknown).toBe(0);
    });
  });

  describe('willSendResponse', () => {
    it('should not count when there are no errors', async () => {
      await plugin.willSendResponse({
        errors: [],
        operationName: 'TestQuery',
      });

      expect(plugin.getMetrics().total).toBe(0);
    });

    it('should not count when errors is undefined', async () => {
      await plugin.willSendResponse({
        operationName: 'TestQuery',
      });

      expect(plugin.getMetrics().total).toBe(0);
    });

    it('should increment VALIDATION_ERROR counter', async () => {
      await plugin.willSendResponse({
        errors: [
          { message: 'Bad input', extensions: { code: ErrorCode.VALIDATION_ERROR } },
        ],
        operationName: 'CreateUser',
      });

      const metrics = plugin.getMetrics();
      expect(metrics.total).toBe(1);
      expect(metrics[ErrorCode.VALIDATION_ERROR]).toBe(1);
    });

    it('should increment UNAUTHORIZED counter', async () => {
      await plugin.willSendResponse({
        errors: [
          { message: 'Not auth', extensions: { code: ErrorCode.UNAUTHORIZED } },
        ],
        operationName: 'GetUser',
      });

      expect(plugin.getMetrics()[ErrorCode.UNAUTHORIZED]).toBe(1);
    });

    it('should increment NOT_FOUND counter', async () => {
      await plugin.willSendResponse({
        errors: [
          { message: 'Not found', extensions: { code: ErrorCode.NOT_FOUND } },
        ],
        operationName: 'GetVehicle',
      });

      expect(plugin.getMetrics()[ErrorCode.NOT_FOUND]).toBe(1);
    });

    it('should increment unknown for unrecognized codes', async () => {
      await plugin.willSendResponse({
        errors: [
          { message: 'weird', extensions: { code: 'SOME_CUSTOM_CODE' } },
        ],
        operationName: 'Test',
      });

      const metrics = plugin.getMetrics();
      expect(metrics.unknown).toBe(1);
      expect(metrics.total).toBe(1);
    });

    it('should increment unknown for errors without code', async () => {
      await plugin.willSendResponse({
        errors: [{ message: 'error without code', extensions: {} }],
        operationName: 'Test',
      });

      expect(plugin.getMetrics().unknown).toBe(1);
    });

    it('should count multiple errors in a single response', async () => {
      await plugin.willSendResponse({
        errors: [
          { message: 'Error 1', extensions: { code: ErrorCode.VALIDATION_ERROR } },
          { message: 'Error 2', extensions: { code: ErrorCode.NOT_FOUND } },
          { message: 'Error 3', extensions: { code: ErrorCode.VALIDATION_ERROR } },
        ],
        operationName: 'BatchOp',
      });

      const metrics = plugin.getMetrics();
      expect(metrics.total).toBe(3);
      expect(metrics[ErrorCode.VALIDATION_ERROR]).toBe(2);
      expect(metrics[ErrorCode.NOT_FOUND]).toBe(1);
    });

    it('should accumulate across multiple responses', async () => {
      await plugin.willSendResponse({
        errors: [{ message: 'e1', extensions: { code: ErrorCode.FORBIDDEN } }],
        operationName: 'Op1',
      });

      await plugin.willSendResponse({
        errors: [{ message: 'e2', extensions: { code: ErrorCode.FORBIDDEN } }],
        operationName: 'Op2',
      });

      expect(plugin.getMetrics()[ErrorCode.FORBIDDEN]).toBe(2);
      expect(plugin.getMetrics().total).toBe(2);
    });
  });

  describe('resetMetrics', () => {
    it('should reset all counters to zero', async () => {
      // Add some errors first
      await plugin.willSendResponse({
        errors: [
          { message: 'e', extensions: { code: ErrorCode.VALIDATION_ERROR } },
          { message: 'e', extensions: { code: ErrorCode.NOT_FOUND } },
        ],
        operationName: 'Test',
      });

      expect(plugin.getMetrics().total).toBe(2);

      plugin.resetMetrics();

      const metrics = plugin.getMetrics();
      expect(metrics.total).toBe(0);
      expect(metrics[ErrorCode.VALIDATION_ERROR]).toBe(0);
      expect(metrics[ErrorCode.NOT_FOUND]).toBe(0);
    });
  });

  describe('getMetrics immutability', () => {
    it('should return a snapshot (not a reference)', async () => {
      const before = plugin.getMetrics();

      await plugin.willSendResponse({
        errors: [
          { message: 'e', extensions: { code: ErrorCode.INTERNAL_ERROR } },
        ],
        operationName: 'Test',
      });

      expect(before.total).toBe(0); // snapshot should not change
      expect(plugin.getMetrics().total).toBe(1);
    });
  });
});
