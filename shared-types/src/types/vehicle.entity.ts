import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, ManyToOne, JoinColumn, OneToMany } from 'typeorm';
import { Operation } from './operation.entity';
import { Device } from './device.entity';
import { AlertEvent } from './alert-event.entity';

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

@Entity('vehicles')
export class Vehicle {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ name: 'operation_id' })
  operationId!: number;

  @Column()
  plate!: string;

  @Column({ nullable: true })
  model!: string | null;

  @Column({ nullable: true })
  year!: number | null;

  @Column({
    type: 'enum',
    enum: VehicleType,
    default: VehicleType.OTHER,
  })
  type!: VehicleType;

  @Column({ nullable: true })
  color!: string | null;

  @Column({ nullable: true })
  chassis!: string | null;

  @Column({ name: 'current_driver_id', nullable: true })
  currentDriverId!: number | null;

  @Column({ name: 'current_device_id', nullable: true })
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

  @ManyToOne(() => Operation, (operation: Operation) => operation.vehicles)
  @JoinColumn({ name: 'operation_id' })
  operation!: Operation;

  @ManyToOne(() => Device, { nullable: true })
  @JoinColumn({ name: 'current_device_id' })
  currentDevice!: Device | null;

  @OneToMany(() => AlertEvent, (alertEvent: AlertEvent) => alertEvent.vehicle)
  alertEvents!: AlertEvent[];
}
