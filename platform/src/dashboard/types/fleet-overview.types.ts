import { ObjectType, Field, Int } from '@nestjs/graphql';

/**
 * Contagem de veículos agrupados por status
 */
@ObjectType()
export class VehicleStatusCount {
  @Field(() => Int)
  active!: number;

  @Field(() => Int)
  maintenance!: number;

  @Field(() => Int)
  inactive!: number;
}

/**
 * Contagem de devices agrupados por status de registro
 */
@ObjectType()
export class DeviceStatusCount {
  @Field(() => Int)
  pending!: number;

  @Field(() => Int)
  active!: number;

  @Field(() => Int)
  suspended!: number;

  @Field(() => Int)
  decommissioned!: number;
}

/**
 * Contagem de alertas agrupados por status
 */
@ObjectType()
export class AlertStatusCount {
  @Field(() => Int, { name: 'new' })
  newCount!: number;

  @Field(() => Int)
  seen!: number;

  @Field(() => Int)
  acknowledged!: number;

  @Field(() => Int)
  resolved!: number;
}

/**
 * Visão geral da frota para uma operação específica
 * Retorna KPIs agregados para o dashboard principal
 */
@ObjectType()
export class FleetOverview {
  @Field(() => Int, { description: 'Total de veículos na operação' })
  totalVehicles!: number;

  @Field(() => Int, { description: 'Veículos online (com telemetria recente)' })
  vehiclesOnline!: number;

  @Field(() => Int, { description: 'Veículos offline (sem telemetria recente)' })
  vehiclesOffline!: number;

  @Field(() => VehicleStatusCount, { description: 'Veículos agrupados por status' })
  vehiclesByStatus!: VehicleStatusCount;

  @Field(() => Int, { description: 'Total de dispositivos vinculados a veículos da operação' })
  totalDevices!: number;

  @Field(() => Int, { description: 'Dispositivos online (com telemetria recente)' })
  devicesOnline!: number;

  @Field(() => Int, { description: 'Dispositivos offline (sem telemetria recente)' })
  devicesOffline!: number;

  @Field(() => DeviceStatusCount, { description: 'Dispositivos agrupados por status de registro' })
  devicesByStatus!: DeviceStatusCount;

  @Field(() => Int, { description: 'Total de alertas ativos (não resolvidos)' })
  activeAlerts!: number;

  @Field(() => AlertStatusCount, { description: 'Alertas agrupados por status' })
  alertsByStatus!: AlertStatusCount;

  @Field(() => Int, { description: 'Total de geocercas ativas na operação' })
  activeGeofences!: number;

  @Field(() => Number, { description: 'Km total rodados hoje por todos os veículos da operação' })
  totalKmToday!: number;

  @Field(() => Number, { nullable: true, description: 'Velocidade média da frota (km/h) baseada na última telemetria' })
  averageSpeed?: number | null;
}
