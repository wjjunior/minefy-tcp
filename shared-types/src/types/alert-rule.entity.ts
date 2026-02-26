import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, ManyToOne, JoinColumn, OneToMany } from 'typeorm';
import { Operation } from './operation.entity';
import { AlertEvent } from './alert-event.entity';

export enum AlertRuleType {
  SPEED = 'speed',
  GEOFENCE = 'geofence',
  OFFLINE = 'offline',
  BATTERY = 'battery',
  FUEL_DROP = 'fuel_drop',
  COOLANT = 'coolant',
}

export enum AlertVehicleScope {
  ALL = 'all',
  SPECIFIC = 'specific',
}

export enum AlertRuleStatus {
  ACTIVE = 'active',
  INACTIVE = 'inactive',
}

@Entity('alert_rules')
export class AlertRule {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ name: 'operation_id' })
  operationId!: number;

  @Column({
    type: 'enum',
    enum: AlertRuleType,
  })
  type!: AlertRuleType;

  @Column({ type: 'jsonb' })
  params!: Record<string, unknown>;

  @Column({
    name: 'vehicle_scope',
    type: 'enum',
    enum: AlertVehicleScope,
    default: AlertVehicleScope.ALL,
  })
  vehicleScope!: AlertVehicleScope;

  @Column({ name: 'vehicle_ids', type: 'simple-array', nullable: true })
  vehicleIds!: number[] | null;

  @Column({ type: 'simple-array', default: 'push' })
  channels!: string[];

  @Column({ name: 'active_hours', type: 'jsonb', nullable: true })
  activeHours!: Record<string, unknown> | null;

  @Column({ name: 'cooldown_min', default: 5 })
  cooldownMin!: number;

  @Column({
    type: 'enum',
    enum: AlertRuleStatus,
    default: AlertRuleStatus.ACTIVE,
  })
  status!: AlertRuleStatus;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;

  @ManyToOne(() => Operation, (operation: Operation) => operation.alertRules)
  @JoinColumn({ name: 'operation_id' })
  operation!: Operation;

  @OneToMany(() => AlertEvent, (alertEvent: AlertEvent) => alertEvent.alertRule)
  alertEvents!: AlertEvent[];
}
