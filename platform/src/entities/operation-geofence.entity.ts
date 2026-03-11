import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
  Unique,
} from 'typeorm';
import { Operation } from './operation.entity';

export enum OperationGeofenceStatus {
  PENDING = 'pending',
  ACTIVE = 'active',
  INACTIVE = 'inactive',
}

@Entity({ name: 'operation_geofences' })
@Unique(['operationId', 'deviceGeofenceId'])
export class OperationGeofence {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ name: 'operation_id', type: 'int' })
  operationId!: number;

  @Column({ name: 'device_geofence_id', type: 'int' })
  deviceGeofenceId!: number;

  @Column({ type: 'varchar', length: 200, nullable: true })
  name!: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  type!: string | null;

  @Column({
    type: 'enum',
    enum: OperationGeofenceStatus,
    default: OperationGeofenceStatus.PENDING,
  })
  status!: OperationGeofenceStatus;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;

  @ManyToOne(() => Operation, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'operation_id' })
  operation!: Operation;
}
