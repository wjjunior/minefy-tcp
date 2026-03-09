/**
 * MNY-124: Platform API Entry Point with Structured Logging
 */
import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { createValidationPipe } from './common/pipes';
import { RequestIdMiddleware } from './common/logger';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);

  // CORS
  const corsOrigins = process.env['CORS_ORIGINS']?.split(',').map(o => o.trim()) || ['http://localhost:3001'];
  app.enableCors({
    origin: corsOrigins,
    credentials: true,
  });

  // MNY-124: Apply request ID middleware for traceable logging
  app.use(new RequestIdMiddleware().use);

  app.useGlobalPipes(createValidationPipe());

  const port = process.env['PLATFORM_PORT'] ?? 3000;
  await app.listen(port);
  
  // MNY-124: Structured startup log
  console.log(JSON.stringify({
    timestamp: new Date().toISOString(),
    level: 'info',
    message: `Platform API running on port ${port}`,
    context: 'Bootstrap',
    port,
    environment: process.env['NODE_ENV'] || 'development',
  }));
}

bootstrap().catch((err: unknown) => {
  // MNY-124: Structured error log
  console.error(JSON.stringify({
    timestamp: new Date().toISOString(),
    level: 'error',
    message: 'Failed to start platform',
    context: 'Bootstrap',
    error: err instanceof Error ? err.message : String(err),
    trace: err instanceof Error ? err.stack : undefined,
  }));
  process.exit(1);
});
