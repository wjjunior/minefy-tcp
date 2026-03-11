import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  Unique,
} from 'typeorm';

@Entity({ name: 'trip_aggregations' })
@Unique(['operationId', 'originGeofenceId', 'destinationGeofenceId', 'periodStart', 'periodEnd'])
export class TripAggregation {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ name: 'operation_id', type: 'int' })
  operationId!: number;

  @Column({ name: 'origin_geofence_id', type: 'int' })
  originGeofenceId!: number;

  @Column({ name: 'destination_geofence_id', type: 'int' })
  destinationGeofenceId!: number;

  @Column({ name: 'trip_count', type: 'int', default: 0 })
  tripCount!: number;

  @Column({ name: 'avg_travel_time_secs', type: 'int', nullable: true })
  avgTravelTimeSecs!: number | null;

  @Column({ name: 'period_start', type: 'timestamptz' })
  periodStart!: Date;

  @Column({ name: 'period_end', type: 'timestamptz' })
  periodEnd!: Date;

  @Column({ name: 'computed_at', type: 'timestamptz' })
  computedAt!: Date;
}
