import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, ManyToOne, JoinColumn, OneToMany } from 'typeorm';
import { Tenant } from './tenant.entity';
import { User } from './user.entity';
import { Vehicle } from './vehicle.entity';
import { Geofence } from './geofence.entity';
import { AlertRule } from './alert-rule.entity';

export enum OperationType {
  MINING = 'mining',
  FACTORY = 'factory',
  DISTRIBUTION = 'distribution',
  OTHER = 'other',
}

export enum OperationStatus {
  ACTIVE = 'active',
  INACTIVE = 'inactive',
}

@Entity('operations')
export class Operation {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ name: 'tenant_id' })
  tenantId!: number;

  @Column()
  name!: string;

  @Column({
    type: 'enum',
    enum: OperationType,
    default: OperationType.OTHER,
  })
  type!: OperationType;

  @Column({ nullable: true })
  address!: string | null;

  @Column({ type: 'geometry', spatialFeatureType: 'Point', nullable: true })
  centerPoint!: object | null;

  @Column({ type: 'geometry', spatialFeatureType: 'Polygon', nullable: true })
  area!: object | null;

  @Column({ default: 'America/Sao_Paulo' })
  timezone!: string;

  @Column({
    type: 'enum',
    enum: OperationStatus,
    default: OperationStatus.ACTIVE,
  })
  status!: OperationStatus;

  @Column({ type: 'jsonb', nullable: true })
  settings!: Record<string, unknown> | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;

  @ManyToOne(() => Tenant, (tenant: Tenant) => tenant.operations)
  @JoinColumn({ name: 'tenant_id' })
  tenant!: Tenant;

  @OneToMany(() => User, (user: User) => user.operations)
  users!: User[];

  @OneToMany(() => Vehicle, (vehicle: Vehicle) => vehicle.operation)
  vehicles!: Vehicle[];

  @OneToMany(() => Geofence, (geofence: Geofence) => geofence.operation)
  geofences!: Geofence[];

  @OneToMany(() => AlertRule, (alertRule: AlertRule) => alertRule.operation)
  alertRules!: AlertRule[];
}
