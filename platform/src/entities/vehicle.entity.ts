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
} from 'typeorm';
import { Operation } from './operation.entity';
import { Device } from './device.entity';
import { AlertEvent } from './alert-event.entity';
import { AlertRule } from './alert-rule.entity';

export enum VehicleType {
  TRUCK = 'truck',
  CAR = 'car',
  MOTORCYCLE = 'motorcycle',
  MACHINE = 'machine',
  OTHER = 'other',
}

export enum VehicleStatus {
  ACTIVE = 'active',
  MAINTENANCE = 'maintenance',
  INACTIVE = 'inactive',
}

@Entity({ name: 'vehicles' })
export class Vehicle {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ name: 'operation_id', type: 'int' })
  operationId!: number;

  @Column({ type: 'varchar', length: 10 })
  plate!: string;

  @Column({ type: 'varchar', length: 100, nullable: true })
  model!: string | null;

  @Column({ type: 'smallint', nullable: true })
  year!: number | null;

  @Column({
    type: 'enum',
    enum: VehicleType,
    default: VehicleType.OTHER,
  })
  type!: VehicleType;

  @Column({ type: 'varchar', length: 30, nullable: true })
  color!: string | null;

  @Column({ type: 'varchar', length: 17, nullable: true })
  chassis!: string | null;

  @Column({ name: 'current_driver_id', type: 'int', nullable: true })
  currentDriverId!: number | null;

  @Column({ name: 'current_device_id', type: 'int', nullable: true, unique: true })
  currentDeviceId!: number | null;

  @Column({
    type: 'enum',
    enum: VehicleStatus,
    default: VehicleStatus.ACTIVE,
  })
  status!: VehicleStatus;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;

  @ManyToOne(() => Operation, (operation) => operation.vehicles)
  @JoinColumn({ name: 'operation_id' })
  operation!: Operation;

  @ManyToOne(() => Device, { nullable: true })
  @JoinColumn({ name: 'current_device_id' })
  currentDevice!: Device | null;

  @OneToMany(() => AlertEvent, (alertEvent) => alertEvent.vehicle)
  alertEvents!: AlertEvent[];

  @ManyToMany(() => AlertRule, (alertRule) => alertRule.vehicles)
  alertRules!: AlertRule[];
}
