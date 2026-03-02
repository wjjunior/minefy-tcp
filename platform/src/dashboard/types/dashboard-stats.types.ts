import { Field, ID, InputType, ObjectType, Int, Float } from '@nestjs/graphql';
import { Type } from 'class-transformer';
import { IsOptional, IsDate, IsArray, IsNumber } from 'class-validator';

/**
 * Input para filtros do dashboard
 */
@InputType()
export class DashboardFilterInput {
  @Field(() => Date, { nullable: true, description: 'Data de início do período' })
  @IsOptional()
  @IsDate()
  @Type(() => Date)
  dataInicio?: Date;

  @Field(() => Date, { nullable: true, description: 'Data de fim do período' })
  @IsOptional()
  @IsDate()
  @Type(() => Date)
  dataFim?: Date;

  @Field(() => [ID], { nullable: true, description: 'IDs das operações para filtrar' })
  @IsOptional()
  @IsArray()
  operationIds?: number[];
}

/**
 * Estatísticas de telemetria agregadas
 */
@ObjectType()
export class TelemetryStats {
  @Field(() => Int, { description: 'Total de registros de telemetria' })
  totalRecords!: number;

  @Field(() => Float, { nullable: true, description: 'Velocidade média (km/h)' })
  avgSpeed?: number | null;

  @Field(() => Float, { nullable: true, description: 'Velocidade máxima (km/h)' })
  maxSpeed?: number | null;

  @Field(() => Float, { nullable: true, description: 'Distância total percorrida (km)' })
  totalDistance?: number | null;

  @Field(() => Float, { nullable: true, description: 'Consumo médio de combustível (L/100km)' })
  avgFuelConsumption?: number | null;

  @Field(() => Float, { nullable: true, description: 'Horas em movimento' })
  movingHours?: number | null;

  @Field(() => Float, { nullable: true, description: 'Horas paradas' })
  stoppedHours?: number | null;
}

/**
 * Estatísticas de alertas agregadas
 */
@ObjectType()
export class AlertStats {
  @Field(() => Int, { description: 'Total de alertas no período' })
  totalAlerts!: number;

  @Field(() => Int, { description: 'Alertas por severidade: Baixa' })
  lowCount!: number;

  @Field(() => Int, { description: 'Alertas por severidade: Média' })
  mediumCount!: number;

  @Field(() => Int, { description: 'Alertas por severidade: Alta' })
  highCount!: number;

  @Field(() => Int, { description: 'Alertas por severidade: Crítica' })
  criticalCount!: number;

  @Field(() => Int, { description: 'Alertas resolvidos' })
  resolvedCount!: number;

  @Field(() => Int, { description: 'Alertas pendentes' })
  pendingCount!: number;
}

/**
 * Estatísticas de veículos agregadas
 */
@ObjectType()
export class VehicleStatsAggregate {
  @Field(() => Int, { description: 'Total de veículos' })
  totalVehicles!: number;

  @Field(() => Int, { description: 'Veículos ativos' })
  activeVehicles!: number;

  @Field(() => Int, { description: 'Veículos em manutenção' })
  maintenanceVehicles!: number;

  @Field(() => Int, { description: 'Veículos inativos' })
  inactiveVehicles!: number;

  @Field(() => Int, { description: 'Veículos online' })
  onlineVehicles!: number;

  @Field(() => Int, { description: 'Veículos offline' })
  offlineVehicles!: number;
}

/**
 * Estatísticas de dispositivos agregadas
 */
@ObjectType()
export class DeviceStatsAggregate {
  @Field(() => Int, { description: 'Total de dispositivos' })
  totalDevices!: number;

  @Field(() => Int, { description: 'Dispositivos pendentes' })
  pendingDevices!: number;

  @Field(() => Int, { description: 'Dispositivos ativos' })
  activeDevices!: number;

  @Field(() => Int, { description: 'Dispositivos suspensos' })
  suspendedDevices!: number;

  @Field(() => Int, { description: 'Dispositivos online' })
  onlineDevices!: number;

  @Field(() => Int, { description: 'Dispositivos offline' })
  offlineDevices!: number;
}

/**
 * Dados de gráfico (série temporal)
 */
@ObjectType()
export class ChartDataPoint {
  @Field(() => Date, { description: 'Data/hora do ponto' })
  timestamp!: Date;

  @Field(() => Float, { description: 'Valor' })
  value!: number;

  @Field(() => String, { nullable: true, description: 'Label ou categoria' })
  label?: string | null;
}

/**
 * Dados de gráfico (agrupados)
 */
@ObjectType()
export class ChartSeries {
  @Field(() => String, { description: 'Nome da série' })
  name!: string;

  @Field(() => [ChartDataPoint], { description: 'Dados da série' })
  data!: ChartDataPoint[];
}

/**
 * Estatísticas de geocercas
 */
@ObjectType()
export class GeofenceStats {
  @Field(() => Int, { description: 'Total de geocercas ativas' })
  totalGeofences!: number;

  @Field(() => Int, { description: 'Entradas em geocercas no período' })
  entriesCount!: number;

  @Field(() => Int, { description: 'Saídas de geocercas no período' })
  exitsCount!: number;

  @Field(() => Int, { description: 'Violações de geocercas no período' })
  violationsCount!: number;
}

/**
 * Resposta principal do dashboardStats
 */
@ObjectType()
export class DashboardStats {
  @Field(() => VehicleStatsAggregate, { description: 'Estatísticas de veículos' })
  vehicles!: VehicleStatsAggregate;

  @Field(() => DeviceStatsAggregate, { description: 'Estatísticas de dispositivos' })
  devices!: DeviceStatsAggregate;

  @Field(() => TelemetryStats, { description: 'Estatísticas de telemetria' })
  telemetry!: TelemetryStats;

  @Field(() => AlertStats, { description: 'Estatísticas de alertas' })
  alerts!: AlertStats;

  @Field(() => GeofenceStats, { description: 'Estatísticas de geocercas' })
  geofences!: GeofenceStats;

  @Field(() => [ChartSeries], { description: 'Dados para gráficos (km por dia)' })
  kmByDay!: ChartSeries[];

  @Field(() => [ChartSeries], { description: 'Dados para gráficos (alertas por dia)' })
  alertsByDay!: ChartSeries[];

  @Field(() => Date, { description: 'Timestamp da última atualização' })
  lastUpdated!: Date;

  @Field(() => String, { description: 'Período das estatísticas' })
  period!: string;
}

/**
 * Payload da subscription dashboardStatsUpdated
 */
@ObjectType()
export class DashboardStatsUpdatedPayload {
  @Field(() => ID, { description: 'ID da operação' })
  operationId!: number;

  @Field(() => DashboardStats, { description: 'Estatísticas atualizadas' })
  stats!: DashboardStats;

  @Field(() => Date, { description: 'Timestamp da atualização' })
  timestamp!: Date;
}
