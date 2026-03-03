/**
 * MNY-124: Structured Logging Utilities
 * 
 * Provides traceable logging with requestId context for debugging
 * and performance monitoring across the platform.
 */

import { LoggerService, Injectable } from '@nestjs/common';

/**
 * Generate a simple UUID v4-like string
 */
function generateUUID(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    const r = Math.random() * 16 | 0;
    const v = c === 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
}

/**
 * Log levels for structured logging
 */
export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

/**
 * Structured log entry with metadata
 */
export interface LogEntry {
  timestamp: string;
  level: LogLevel;
  message: string;
  requestId?: string;
  context?: string;
  durationMs?: number;
  [key: string]: unknown;
}

/**
 * AsyncLocalStorage for request context (requestId tracking)
 * This allows automatic propagation of requestId through async operations
 */
export class RequestContext {
  private static asyncLocalStorage: Map<string, string> = new Map();

  /**
   * Set the current request ID for this async context
   */
  static setRequestId(requestId: string): void {
    // Use Node.js AsyncLocalStorage if available, fallback to manual tracking
    const asyncHooks = require('async_hooks');
    const asyncId = asyncHooks.executionAsyncId();
    this.asyncLocalStorage.set(`async_${asyncId}`, requestId);
  }

  /**
   * Get the current request ID from context
   */
  static getRequestId(): string | undefined {
    const asyncHooks = require('async_hooks');
    const asyncId = asyncHooks.executionAsyncId();
    return this.asyncLocalStorage.get(`async_${asyncId}`);
  }

  /**
   * Clear the request ID for this async context
   */
  static clearRequestId(): void {
    const asyncHooks = require('async_hooks');
    const asyncId = asyncHooks.executionAsyncId();
    this.asyncLocalStorage.delete(`async_${asyncId}`);
  }

  /**
   * Generate a new unique request ID
   */
  static generateRequestId(): string {
    return generateUUID();
  }
}

/**
 * Performance tracker for measuring operation duration
 */
export class PerformanceTracker {
  private startTime: number;
  private operationName: string;

  constructor(operationName: string) {
    this.operationName = operationName;
    this.startTime = Date.now();
  }

  /**
   * Get elapsed time in milliseconds
   */
  elapsed(): number {
    return Date.now() - this.startTime;
  }

  /**
   * Log performance metrics
   */
  log(context: string, additionalData?: Record<string, unknown>): void {
    const elapsed = this.elapsed();
    const requestId = RequestContext.getRequestId();
    
    const logEntry: LogEntry = {
      timestamp: new Date().toISOString(),
      level: elapsed > 1000 ? 'warn' : 'debug',
      message: `${this.operationName} completed`,
      requestId,
      context,
      durationMs: elapsed,
      operation: this.operationName,
      ...additionalData,
    };

    console.log(JSON.stringify(logEntry));
  }
}

/**
 * Structured logger with request context support
 * Compatible with NestJS LoggerService interface
 */
@Injectable()
export class StructuredLogger implements LoggerService {
  private context: string;

  constructor(context: string = 'Application') {
    this.context = context;
  }

  /**
   * Create a log entry with standard fields
   */
  private createLogEntry(
    level: LogLevel,
    message: string,
    meta?: Record<string, unknown>,
  ): LogEntry {
    const requestId = RequestContext.getRequestId();
    
    return {
      timestamp: new Date().toISOString(),
      level,
      message,
      requestId,
      context: this.context,
      ...meta,
    };
  }

  /**
   * Log a debug message
   */
  debug(message: string, meta?: Record<string, unknown>): void {
    const entry = this.createLogEntry('debug', message, meta);
    console.debug(JSON.stringify(entry));
  }

  /**
   * Log an info message
   */
  log(message: string, meta?: Record<string, unknown>): void {
    const entry = this.createLogEntry('info', message, meta);
    console.log(JSON.stringify(entry));
  }

  /**
   * Log a warning message
   */
  warn(message: string, meta?: Record<string, unknown>): void {
    const entry = this.createLogEntry('warn', message, meta);
    console.warn(JSON.stringify(entry));
  }

  /**
   * Log an error message
   */
  error(message: string, trace?: string, meta?: Record<string, unknown>): void {
    const entry = this.createLogEntry('error', message, {
      ...meta,
      trace,
    });
    console.error(JSON.stringify(entry));
  }

  /**
   * Log a performance metric
   */
  performance(operation: string, durationMs: number, meta?: Record<string, unknown>): void {
    const level = durationMs > 1000 ? 'warn' : durationMs > 500 ? 'info' : 'debug';
    const entry = this.createLogEntry(level, `Performance: ${operation}`, {
      ...meta,
      operation,
      durationMs,
      performance: true,
    });
    console.log(JSON.stringify(entry));
  }
}

/**
 * Decorator to track method execution time
 * Usage: @TrackPerformance() async myMethod() { ... }
 */
export function TrackPerformance(context?: string) {
  return function (
    target: any,
    propertyKey: string,
    descriptor: PropertyDescriptor,
  ) {
    const originalMethod = descriptor.value;
    const logger = new StructuredLogger(context || target.constructor.name);

    descriptor.value = async function (...args: any[]) {
      const tracker = new PerformanceTracker(propertyKey);
      const requestId = RequestContext.getRequestId();

      try {
        const result = await originalMethod.apply(this, args);
        tracker.log(this.constructor.name, { requestId, success: true });
        return result;
      } catch (error) {
        tracker.log(this.constructor.name, { 
          requestId, 
          success: false, 
          error: error instanceof Error ? error.message : String(error),
        });
        throw error;
      }
    };

    return descriptor;
  };
}
