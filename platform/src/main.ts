import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { AppModule } from './app.module';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const port = process.env['PLATFORM_PORT'] ?? 3000;
  await app.listen(port);
  console.log(`Platform API running on port ${port}`);
}

bootstrap().catch((err: unknown) => {
  console.error('Failed to start platform:', err);
  process.exit(1);
});
