import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { Operation } from './operation.entity';

export enum GeofenceType {
  POLYGON = 'polygon',
  CIRCLE = 'circle',
}

export enum GeofenceTriggerOn {
  ENTER = 'enter',
  EXIT = 'exit',
  BOTH = 'both',
}

export enum GeofenceStatus {
  ACTIVE = 'active',
  INACTIVE = 'inactive',
}

@Entity({ name: 'geofences' })
export class Geofence {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ name: 'operation_id', type: 'int' })
  operationId!: number;

  @Column({ type: 'varchar', length: 200 })
  name!: string;

  @Column({
    type: 'enum',
    enum: GeofenceType,
  })
  type!: GeofenceType;

  @Column({
    type: 'geography',
    srid: 4326,
  })
  geometry!: object;

  @Column({ type: 'varchar', length: 7, default: '#FF0000' })
  color!: string;

  @Column({
    name: 'trigger_on',
    type: 'enum',
    enum: GeofenceTriggerOn,
    default: GeofenceTriggerOn.BOTH,
  })
  triggerOn!: GeofenceTriggerOn;

  @Column({ name: 'active_hours', type: 'jsonb', nullable: true })
  activeHours!: Record<string, unknown> | null;

  @Column({ name: 'vehicle_ids', type: 'integer', array: true, nullable: true })
  vehicleIds!: number[] | null;

  @Column({
    type: 'enum',
    enum: GeofenceStatus,
    default: GeofenceStatus.ACTIVE,
  })
  status!: GeofenceStatus;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;

  @ManyToOne(() => Operation, (operation) => operation.geofences)
  @JoinColumn({ name: 'operation_id' })
  operation!: Operation;
}
