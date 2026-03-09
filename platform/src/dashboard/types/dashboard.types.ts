import { ObjectType, Field, ID, Float, Int, registerEnumType } from '@nestjs/graphql';

/**
 * Stats Period Enum
 */
export enum StatsPeriod {
  TODAY = 'today',
  YESTERDAY = 'yesterday',
  LAST_7_DAYS = 'last_7_days',
  LAST_30_DAYS = 'last_30_days',
  THIS_MONTH = 'this_month',
  LAST_MONTH = 'last_month',
  CUSTOM = 'custom',
}

registerEnumType(StatsPeriod, {
  name: 'StatsPeriod',
  description: 'Período para estatísticas',
});

/**
 * Telemetry Summary Type
 */
@ObjectType()
export class TelemetrySummary {
  @Field(() => Int)
  totalRecords!: number;

  @Field(() => Float, { nullable: true })
  avgSpeed!: number | null;

  @Field(() => Float, { nullable: true })
  maxSpeed!: number | null;

  @Field(() => Float, { nullable: true })
  totalDistance!: number | null;

  @Field(() => Float, { nullable: true })
  avgFuelConsumption!: number | null;

  @Field(() => Date, { nullable: true })
  lastUpdate!: Date | null;
}

/**
 * Dashboard Summary Type
 */
@ObjectType()
export class DashboardSummary {
  @Field(() => Int)
  totalVehicles!: number;

  @Field(() => Int)
  activeVehicles!: number;

  @Field(() => Int)
  totalDevices!: number;

  @Field(() => Int)
  onlineDevices!: number;

  @Field(() => Int)
  offlineDevices!: number;

  @Field(() => Int)
  pendingAlerts!: number;

  @Field(() => TelemetrySummary)
  telemetrySummary!: TelemetrySummary;
}

/**
 * Vehicle Stats Type
 */
@ObjectType()
export class VehicleStats {
  @Field(() => ID)
  vehicleId!: number;

  @Field(() => Float)
  totalDistance!: number;

  @Field(() => Float)
  avgSpeed!: number;

  @Field(() => Float)
  movingTime!: number; // em horas

  @Field(() => Float)
  stoppedTime!: number; // em horas

  @Field(() => Float, { nullable: true })
  fuelConsumption!: number | null; // litros

  @Field(() => Float, { nullable: true })
  fuelEfficiency!: number | null; // km/l

  @Field(() => Int)
  tripsCount!: number;

  @Field(() => Date)
  periodStart!: Date;

  @Field(() => Date)
  periodEnd!: Date;
}

/**
 * Position Heatmap Point
 */
@ObjectType()
export class HeatmapPoint {
  @Field(() => Float)
  latitude!: number;

  @Field(() => Float)
  longitude!: number;

  @Field(() => Int)
  intensity!: number;
}

/**
 * Alert Severity Count
 */
@ObjectType()
export class AlertSeverityCount {
  @Field(() => String)
  severity!: string;

  @Field(() => Int)
  count!: number;
}

/**
 * Fleet Overview Type (dashboard variant)
 */
@ObjectType('DashboardFleetOverview')
export class FleetOverview {
  @Field(() => Int)
  totalVehicles!: number;

  @Field(() => Int)
  vehiclesOnline!: number;

  @Field(() => Int)
  vehiclesOffline!: number;

  @Field(() => Int)
  vehiclesMoving!: number;

  @Field(() => Int)
  vehiclesStopped!: number;

  @Field(() => Int)
  activeAlerts!: number;

  @Field(() => Float)
  totalKmToday!: number;

  @Field(() => Float)
  averageSpeed!: number;

  @Field(() => [HeatmapPoint])
  heatmap!: HeatmapPoint[];

  @Field(() => [AlertSeverityCount])
  alertsBySeverity!: AlertSeverityCount[];
}

/**
 * Route Point for replay (dashboard variant)
 */
@ObjectType('DashboardRoutePoint')
export class RoutePoint {
  @Field(() => Date)
  timestamp!: Date;

  @Field(() => Float)
  latitude!: number;

  @Field(() => Float)
  longitude!: number;

  @Field(() => Float, { nullable: true })
  speed!: number | null;

  @Field(() => Float, { nullable: true })
  direction!: number | null;
}