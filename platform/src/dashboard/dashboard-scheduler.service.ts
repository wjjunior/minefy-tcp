import { Injectable, Logger, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Operation } from '../entities/operation.entity';
import { DashboardService } from './dashboard.service';
import { RedisPubSubService } from '../graphql/pubsub/redis-pubsub.service';

/**
 * MNY-149: Serviço de agendamento para atualizações em tempo real do dashboard
 * Publica atualizações a cada 30 segundos para operações ativas
 */
@Injectable()
export class DashboardSchedulerService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(DashboardSchedulerService.name);
  private intervalId?: NodeJS.Timeout;
  private readonly UPDATE_INTERVAL_MS = 30000; // 30 segundos

  constructor(
    @InjectRepository(Operation) private readonly operationRepo: Repository<Operation>,
    private readonly dashboardService: DashboardService,
    private readonly redisPubSub: RedisPubSubService,
    private readonly configService: ConfigService,
  ) {}

  async onModuleInit(): Promise<void> {
    const enabled = this.configService.get<boolean>('DASHBOARD_SCHEDULER_ENABLED', true);

    if (enabled) {
      this.logger.log(`Dashboard scheduler starting (interval: ${this.UPDATE_INTERVAL_MS}ms)`);
      this.startScheduler();
    } else {
      this.logger.log('Dashboard scheduler is disabled');
    }
  }

  onModuleDestroy(): void {
    this.stopScheduler();
  }

  /**
   * Inicia o agendador de atualizações
   */
  private startScheduler(): void {
    // Executar imediatamente na inicialização
    this.publishUpdates().catch(err => {
      this.logger.error('Error in initial dashboard update:', err);
    });

    // Agendar execuções periódicas
    this.intervalId = setInterval(() => {
      this.publishUpdates().catch(err => {
        this.logger.error('Error in scheduled dashboard update:', err);
      });
    }, this.UPDATE_INTERVAL_MS);
  }

  /**
   * Para o agendador
   */
  private stopScheduler(): void {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = undefined;
      this.logger.log('Dashboard scheduler stopped');
    }
  }

  /**
   * Publica atualizações para todas as operações ativas
   */
  private async publishUpdates(): Promise<void> {
    try {
      // Buscar operações ativas
      const operations = await this.operationRepo.find({
        where: { status: 'active' as any },
        select: ['id'],
      });

      this.logger.debug(`Publishing updates for ${operations.length} operations`);

      // Publicar atualização para cada operação
      for (const operation of operations) {
        try {
          const stats = await this.dashboardService.getDashboardStats({
            operationIds: [operation.id],
          });

          await this.dashboardService.publishStatsUpdate(operation.id, stats);
        } catch (error) {
          this.logger.warn(`Failed to publish update for operation ${operation.id}:`, error);
        }
      }
    } catch (error) {
      this.logger.error('Failed to fetch operations for dashboard update:', error);
    }
  }

  /**
   * Força uma atualização imediata para uma operação específica
   * Usado quando eventos importantes ocorrem (novo alerta, etc.)
   */
  async triggerImmediateUpdate(operationId: number): Promise<void> {
    try {
      const stats = await this.dashboardService.getDashboardStats({
        operationIds: [operationId],
      });

      await this.dashboardService.publishStatsUpdate(operationId, stats);
      this.logger.debug(`Immediate update triggered for operation ${operationId}`);
    } catch (error) {
      this.logger.error(`Failed to trigger immediate update for operation ${operationId}:`, error);
      throw error;
    }
  }
}
