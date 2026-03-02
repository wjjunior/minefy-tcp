import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  ManyToOne,
  ManyToMany,
  OneToMany,
  JoinColumn,
} from 'typeorm';
import { Tenant } from './tenant.entity';
import { Contract } from './contract.entity';
import { User } from './user.entity';
import { Vehicle } from './vehicle.entity';
import { Geofence } from './geofence.entity';
import { AlertRule } from './alert-rule.entity';
import { Webhook } from './webhook.entity';
import { EmailTemplate } from './email-template.entity';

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

@Entity({ name: 'operations' })
export class Operation {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ name: 'tenant_id', type: 'int' })
  tenantId!: number;

  @Column({ name: 'contract_id', type: 'int', nullable: true })
  contractId!: number | null;

  @Column({ type: 'varchar', length: 200 })
  name!: string;

  @Column({
    type: 'enum',
    enum: OperationType,
    default: OperationType.OTHER,
  })
  type!: OperationType;

  @Column({ type: 'text', nullable: true })
  address!: string | null;

  @Column({
    name: 'center_point',
    type: 'geography',
    spatialFeatureType: 'Point',
    srid: 4326,
    nullable: true,
  })
  centerPoint!: object | null;

  @Column({
    type: 'geography',
    nullable: true,
  })
  area!: object | null;

  @Column({ type: 'varchar', length: 50 })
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

  @DeleteDateColumn({ name: 'deleted_at', nullable: true })
  deletedAt!: Date | null;

  @ManyToOne(() => Tenant, (tenant) => tenant.operations)
  @JoinColumn({ name: 'tenant_id' })
  tenant!: Tenant;

  @ManyToOne(() => Contract, (contract) => contract.operations, { nullable: true })
  @JoinColumn({ name: 'contract_id' })
  contract!: Contract | null;

  @ManyToMany(() => User, (user) => user.operations)
  users!: User[];

  @OneToMany(() => Vehicle, (vehicle) => vehicle.operation)
  vehicles!: Vehicle[];

  @OneToMany(() => Geofence, (geofence) => geofence.operation)
  geofences!: Geofence[];

  @OneToMany(() => AlertRule, (alertRule) => alertRule.operation)
  alertRules!: AlertRule[];

  @OneToMany(() => Webhook, (webhook) => webhook.operation)
  webhooks!: Webhook[];

  @OneToMany(() => EmailTemplate, (template) => template.operation)
  emailTemplates!: EmailTemplate[];
}
