import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { Device } from './device.entity';

@Entity({ name: 'telemetry' })
export class Telemetry {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id!: string;

  @Column({ name: 'device_id', type: 'int' })
  deviceId!: number;

  @Column({ name: 'recorded_at', type: 'timestamptz' })
  recordedAt!: Date;

  @Column({ name: 'received_at', type: 'timestamptz', nullable: true })
  receivedAt!: Date | null;

  @Column({
    type: 'geography',
    spatialFeatureType: 'Point',
    srid: 4326,
    nullable: true,
  })
  position!: object | null;

  @Column({ type: 'double precision', nullable: true })
  latitude!: number | null;

  @Column({ type: 'double precision', nullable: true })
  longitude!: number | null;

  @Column({ type: 'smallint', nullable: true })
  satellites!: number | null;

  @Column({ name: 'gps_valid', type: 'boolean', nullable: true })
  gpsValid!: boolean | null;

  @Column({ type: 'double precision', nullable: true })
  speed!: number | null;

  @Column({ type: 'double precision', nullable: true })
  direction!: number | null;

  @Column({ type: 'double precision', nullable: true })
  elevation!: number | null;

  @Column({ type: 'double precision', nullable: true })
  hdop!: number | null;

  @Column({ name: 'fuel_level', type: 'double precision', nullable: true })
  fuelLevel!: number | null;

  @Column({ name: 'coolant_temp', type: 'double precision', nullable: true })
  coolantTemp!: number | null;

  @Column({ name: 'engine_rpm', type: 'int', nullable: true })
  engineRpm!: number | null;

  @Column({ name: 'fuel_used', type: 'double precision', nullable: true })
  fuelUsed!: number | null;

  @Column({ type: 'double precision', nullable: true })
  mileage!: number | null;

  @Column({ name: 'eco_accel', type: 'double precision', nullable: true })
  ecoAccel!: number | null;

  @Column({ name: 'eco_brake', type: 'double precision', nullable: true })
  ecoBrake!: number | null;

  @Column({ name: 'eco_cornering', type: 'double precision', nullable: true })
  ecoCornering!: number | null;

  @Column({ name: 'geofence_id', type: 'int', nullable: true })
  geofenceId!: number | null;

  @Column({ name: 'cycle_start_at', type: 'timestamptz', nullable: true })
  cycleStartAt!: Date | null;

  @Column({ name: 'queue_time_secs', type: 'int', nullable: true })
  queueTimeSecs!: number | null;

  @Column({ name: 'loading_time_secs', type: 'int', nullable: true })
  loadingTimeSecs!: number | null;

  @Column({ name: 'cycle_end_at', type: 'timestamptz', nullable: true })
  cycleEndAt!: Date | null;

  @Column({ name: 'extended_data', type: 'jsonb', nullable: true })
  extendedData!: Record<string, unknown> | null;

  @Column({ name: 'raw_packet', type: 'bytea', nullable: true })
  rawPacket!: Buffer | null;

  @ManyToOne(() => Device, (device) => device.telemetry)
  @JoinColumn({ name: 'device_id' })
  device!: Device;
}
