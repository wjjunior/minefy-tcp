import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';
import { AlertRule } from './alert-rule.entity';
import { Vehicle } from './vehicle.entity';
import { Device } from './device.entity';
import { User } from './user.entity';

export enum AlertEventStatus {
  NEW = 'new',
  SEEN = 'seen',
  ACKNOWLEDGED = 'acknowledged',
  RESOLVED = 'resolved',
}

@Entity({ name: 'alert_events' })
export class AlertEvent {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id!: string;

  @Column({ name: 'alert_rule_id', type: 'int' })
  alertRuleId!: number;

  @Column({ name: 'vehicle_id', type: 'int' })
  vehicleId!: number;

  @Column({ name: 'device_id', type: 'int' })
  deviceId!: number;

  @Column({
    type: 'geography',
    spatialFeatureType: 'Point',
    srid: 4326,
  })
  position!: object;

  @Column({ name: 'triggered_at', type: 'timestamptz' })
  triggeredAt!: Date;

  @Column({ name: 'trigger_value', type: 'varchar', length: 100 })
  triggerValue!: string;

  @Column({
    type: 'enum',
    enum: AlertEventStatus,
    default: AlertEventStatus.NEW,
  })
  status!: AlertEventStatus;

  @Column({ name: 'resolved_by', type: 'int', nullable: true })
  resolvedBy!: number | null;

  @Column({ name: 'resolved_at', type: 'timestamptz', nullable: true })
  resolvedAt!: Date | null;

  @Column({ type: 'text', nullable: true })
  notes!: string | null;

  @ManyToOne(() => AlertRule, (alertRule) => alertRule.alertEvents)
  @JoinColumn({ name: 'alert_rule_id' })
  alertRule!: AlertRule;

  @ManyToOne(() => Vehicle, (vehicle) => vehicle.alertEvents)
  @JoinColumn({ name: 'vehicle_id' })
  vehicle!: Vehicle;

  @ManyToOne(() => Device, (device) => device.alertEvents)
  @JoinColumn({ name: 'device_id' })
  device!: Device;

  @ManyToOne(() => User, { nullable: true })
  @JoinColumn({ name: 'resolved_by' })
  resolvedByUser!: User | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;
}
