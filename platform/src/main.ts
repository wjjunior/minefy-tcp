import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { createValidationPipe } from './common/pipes';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);

  app.useGlobalPipes(createValidationPipe());

  const port = process.env['PLATFORM_PORT'] ?? 3000;
  await app.listen(port);
  console.log(`Platform API running on port ${port}`);
}

bootstrap().catch((err: unknown) => {
  console.error('Failed to start platform:', err);
  process.exit(1);
});
