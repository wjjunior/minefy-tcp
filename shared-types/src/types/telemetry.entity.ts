import { Entity, PrimaryColumn, Column, ManyToOne, JoinColumn, CreateDateColumn } from 'typeorm';
import { Device } from './device.entity';

@Entity('telemetry')
export class Telemetry {
  @PrimaryColumn()
  id!: string;

  @Column({ name: 'device_id' })
  deviceId!: number;

  @Column({ name: 'recorded_at' })
  recordedAt!: Date;

  @Column({ name: 'received_at', nullable: true })
  receivedAt!: Date | null;

  @Column({ type: 'geometry', spatialFeatureType: 'Point', nullable: true })
  position!: object | null;

  @Column({ type: 'decimal', precision: 10, scale: 8, nullable: true })
  latitude!: number | null;

  @Column({ type: 'decimal', precision: 11, scale: 8, nullable: true })
  longitude!: number | null;

  @Column({ nullable: true })
  satellites!: number | null;

  @Column({ name: 'gps_valid', nullable: true })
  gpsValid!: boolean | null;

  @Column({ type: 'decimal', precision: 5, scale: 2, nullable: true })
  speed!: number | null;

  @Column({ nullable: true })
  direction!: number | null;

  @Column({ type: 'decimal', precision: 8, scale: 2, nullable: true })
  elevation!: number | null;

  @Column({ type: 'decimal', precision: 4, scale: 2, nullable: true })
  hdop!: number | null;

  @Column({ name: 'fuel_level', type: 'decimal', precision: 5, scale: 2, nullable: true })
  fuelLevel!: number | null;

  @Column({ name: 'coolant_temp', nullable: true })
  coolantTemp!: number | null;

  @Column({ name: 'engine_rpm', nullable: true })
  engineRpm!: number | null;

  @Column({ name: 'fuel_used', type: 'decimal', precision: 10, scale: 3, nullable: true })
  fuelUsed!: number | null;

  @Column({ type: 'decimal', precision: 12, scale: 3, nullable: true })
  mileage!: number | null;

  @Column({ name: 'eco_accel', type: 'decimal', precision: 4, scale: 2, nullable: true })
  ecoAccel!: number | null;

  @Column({ name: 'eco_brake', type: 'decimal', precision: 4, scale: 2, nullable: true })
  ecoBrake!: number | null;

  @Column({ name: 'eco_cornering', type: 'decimal', precision: 4, scale: 2, nullable: true })
  ecoCornering!: number | null;

  @Column({ name: 'extended_data', type: 'jsonb', nullable: true })
  extendedData!: Record<string, unknown> | null;

  @Column({ name: 'raw_packet', type: 'bytea', nullable: true })
  rawPacket!: Buffer | null;

  @ManyToOne(() => Device, (device: Device) => device.telemetry)
  @JoinColumn({ name: 'device_id' })
  device!: Device;
}
