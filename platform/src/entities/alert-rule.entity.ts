import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  OneToMany,
  JoinColumn,
  ManyToMany,
  JoinTable,
} from 'typeorm';
import { Operation } from './operation.entity';
import { AlertEvent } from './alert-event.entity';
import { Vehicle } from './vehicle.entity';

export enum AlertRuleType {
  SPEED = 'speed',
  GEOFENCE = 'geofence',
  OFFLINE = 'offline',
  BATTERY = 'battery',
  FUEL_DROP = 'fuel_drop',
  COOLANT = 'coolant',
  RPM = 'rpm',
}

export enum AlertVehicleScope {
  ALL = 'all',
  SPECIFIC = 'specific',
}

export enum AlertRuleStatus {
  ACTIVE = 'active',
  INACTIVE = 'inactive',
}

@Entity({ name: 'alert_rules' })
export class AlertRule {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ name: 'operation_id', type: 'int' })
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

  @Column({ name: 'vehicle_ids', type: 'integer', array: true, nullable: true })
  vehicleIds!: number[] | null;

  @Column({ type: 'varchar', array: true })
  channels!: string[];

  @Column({ name: 'active_hours', type: 'jsonb', nullable: true })
  activeHours!: Record<string, unknown> | null;

  @Column({ name: 'cooldown_min', type: 'int', default: 15 })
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

  @ManyToOne(() => Operation, (operation) => operation.alertRules)
  @JoinColumn({ name: 'operation_id' })
  operation!: Operation;

  @OneToMany(() => AlertEvent, (alertEvent) => alertEvent.alertRule)
  alertEvents!: AlertEvent[];

  @ManyToMany(() => Vehicle, (vehicle) => vehicle.alertRules)
  @JoinTable({
    name: 'alert_rule_vehicles',
    joinColumn: { name: 'alert_rule_id', referencedColumnName: 'id' },
    inverseJoinColumn: { name: 'vehicle_id', referencedColumnName: 'id' },
  })
  vehicles!: Vehicle[];
}
