/**
 * MNY-124: Request ID Middleware
 * 
 * Attaches a unique requestId to each incoming HTTP request
 * for traceable logging and debugging across the platform.
 */

import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { RequestContext } from './structured-logger';

/**
 * Extended Request interface with requestId
 */
export interface RequestWithId extends Request {
  requestId: string;
}

/**
 * Middleware to attach requestId to all incoming requests
 */
@Injectable()
export class RequestIdMiddleware implements NestMiddleware {
  use(req: RequestWithId, res: Response, next: NextFunction): void {
    // Generate or extract requestId
    const requestId = 
      req.headers['x-request-id'] as string ||
      req.headers['x-correlation-id'] as string ||
      RequestContext.generateRequestId();

    // Attach to request object
    req.requestId = requestId;

    // Set in context for logging
    RequestContext.setRequestId(requestId);

    // Add response header for client tracking
    res.setHeader('x-request-id', requestId);

    // Log incoming request
    const logEntry = {
      timestamp: new Date().toISOString(),
      level: 'info',
      message: `Incoming ${req.method} ${req.path}`,
      requestId,
      context: 'RequestIdMiddleware',
      method: req.method,
      path: req.path,
      userAgent: req.headers['user-agent'],
      ip: req.ip || req.connection.remoteAddress,
    };
    console.log(JSON.stringify(logEntry));

    // Track response time
    const startTime = Date.now();
    
    res.on('finish', () => {
      const durationMs = Date.now() - startTime;
      const responseLog = {
        timestamp: new Date().toISOString(),
        level: res.statusCode >= 400 ? 'warn' : 'info',
        message: `Completed ${req.method} ${req.path}`,
        requestId,
        context: 'RequestIdMiddleware',
        method: req.method,
        path: req.path,
        statusCode: res.statusCode,
        durationMs,
      };
      console.log(JSON.stringify(responseLog));
      RequestContext.clearRequestId();
    });

    next();
  }
}
