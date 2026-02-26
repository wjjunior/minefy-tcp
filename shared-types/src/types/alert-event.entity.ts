import { Entity, PrimaryColumn, Column, ManyToOne, JoinColumn } from 'typeorm';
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

@Entity('alert_events')
export class AlertEvent {
  @PrimaryColumn()
  id!: string;

  @Column({ name: 'alert_rule_id' })
  alertRuleId!: number;

  @Column({ name: 'vehicle_id' })
  vehicleId!: number;

  @Column({ name: 'device_id' })
  deviceId!: number;

  @Column({ type: 'geometry', spatialFeatureType: 'Point' })
  position!: object;

  @Column({ name: 'triggered_at' })
  triggeredAt!: Date;

  @Column({ name: 'trigger_value' })
  triggerValue!: string;

  @Column({
    type: 'enum',
    enum: AlertEventStatus,
    default: AlertEventStatus.NEW,
  })
  status!: AlertEventStatus;

  @Column({ name: 'resolved_by', nullable: true })
  resolvedBy!: number | null;

  @Column({ name: 'resolved_at', nullable: true })
  resolvedAt!: Date | null;

  @Column({ nullable: true })
  notes!: string | null;

  @ManyToOne(() => AlertRule, (alertRule: AlertRule) => alertRule.alertEvents)
  @JoinColumn({ name: 'alert_rule_id' })
  alertRule!: AlertRule;

  @ManyToOne(() => Vehicle, (vehicle: Vehicle) => vehicle.alertEvents)
  @JoinColumn({ name: 'vehicle_id' })
  vehicle!: Vehicle;

  @ManyToOne(() => Device, (device: Device) => device.alertEvents)
  @JoinColumn({ name: 'device_id' })
  device!: Device;

  @ManyToOne(() => User, { nullable: true })
  @JoinColumn({ name: 'resolved_by' })
  resolvedByUser!: User | null;
}
