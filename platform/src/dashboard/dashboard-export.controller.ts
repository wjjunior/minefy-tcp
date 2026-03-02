import { Controller, Get, Query, Res, UseGuards } from '@nestjs/common';
import { Response } from 'express';
import { DashboardService } from './dashboard.service';
import { DashboardFilterInput } from './types/dashboard-stats.types';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

/**
 * DTO para filtros de exportação (query params)
 */
class ExportFilterDto implements Partial<DashboardFilterInput> {
  dataInicio?: Date;
  dataFim?: Date;
  operationIds?: number[];
}

/**
 * MNY-150: Controller para exportação de relatórios do dashboard
 * Endpoint: /api/dashboard/export
 */
@Controller('api/dashboard')
@UseGuards(JwtAuthGuard)
export class DashboardExportController {
  constructor(private readonly dashboardService: DashboardService) {}

  /**
   * Exporta relatório do dashboard em formato CSV
   * GET /api/dashboard/export?format=csv&dataInicio=...&dataFim=...&operationIds=...
   */
  @Get('export')
  async exportDashboard(
    @Query() query: ExportFilterDto,
    @Res() res: Response,
    @Query('format') format: string = 'csv',
  ): Promise<void> {
    // Construir filtro a partir dos query params
    const filter: DashboardFilterInput = {};

    if (query.dataInicio) {
      filter.dataInicio = new Date(query.dataInicio);
    }

    if (query.dataFim) {
      filter.dataFim = new Date(query.dataFim);
    }

    if (query.operationIds) {
      // Suporta operationIds como array ou string separada por vírgula
      const ids = Array.isArray(query.operationIds)
        ? query.operationIds
        : String(query.operationIds).split(',').map(id => parseInt(id.trim(), 10)).filter(Boolean);
      filter.operationIds = ids;
    }

    // Exportar em CSV
    const { csv, filename } = await this.dashboardService.exportDashboardCsv(filter);

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(csv);
  }
}
