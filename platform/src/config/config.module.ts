import { Module, Global } from '@nestjs/common';
import { ConfigModule as NestConfigModule } from '@nestjs/config';
import { MinefyConfigService } from './config.service';

/**
 * Minefy Configuration Module
 * 
 * Provides validated configuration with fail-fast behavior
 * Replaces the default NestJS ConfigModule with enhanced validation
 * 
 * Usage:
 * ```typescript
 * @Module({
 *   imports: [ConfigModule],
 * })
 * export class SomeModule {}
 * ```
 * 
 * Then inject:
 * ```typescript
 * constructor(private config: MinefyConfigService) {}
 * ```
 */
@Global()
@Module({
  imports: [
    NestConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', '../.env'],
      cache: true,
      expandVariables: true,
    }),
  ],
  providers: [MinefyConfigService],
  exports: [MinefyConfigService],
})
export class ConfigModule {}
