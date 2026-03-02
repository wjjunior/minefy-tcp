import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DashboardService } from './dashboard.service';
import { DashboardResolver } from './dashboard.resolver';
import { DashboardExportController } from './dashboard-export.controller';
import { DashboardSchedulerService } from './dashboard-scheduler.service';
import { OperationsModule } from '../operations/operations.module';
import { ReadPermissionGuard } from '../operations/guards/permission.guard';
import { PubsubModule } from '../graphql/pubsub/pubsub.module';
import { Operation } from '../entities/operation.entity';

/**
 * Dashboard Module
 *
 * Providers:
 * - DashboardService: Cálculo de KPIs e agregações
 * - DashboardResolver: Queries e Subscriptions GraphQL
 * - DashboardExportController: Endpoint REST para exportação
 * - DashboardSchedulerService: Atualizações periódicas (30s)
 *
 * Features:
 * - MNY-148: Filtros por período e operação
 * - MNY-149: Atualização em tempo real (WebSocket/Subscription)
 * - MNY-150: Export de relatórios (CSV)
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([Operation]),
    OperationsModule,
    PubsubModule,
  ],
  controllers: [DashboardExportController],
  providers: [
    DashboardService,
    DashboardResolver,
    DashboardSchedulerService,
    ReadPermissionGuard,
  ],
  exports: [DashboardService, DashboardSchedulerService],
})
export class DashboardModule {}
