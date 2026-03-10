import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  OneToMany,
  JoinColumn,
} from 'typeorm';
import { Tenant } from './tenant.entity';
import { Telemetry } from './telemetry.entity';
import { AlertEvent } from './alert-event.entity';
import { ConnectionLog } from './connection-log.entity';

export enum DeviceRegistrationStatus {
  PENDING = 'pending',
  ACTIVE = 'active',
  SUSPENDED = 'suspended',
  DECOMMISSIONED = 'decommissioned',
}

@Entity({ name: 'devices' })
export class Device {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'varchar', length: 15, unique: true })
  imei!: string;

  @Column({ name: 'tenant_id', type: 'int', nullable: true })
  tenantId!: number | null;

  @Column({ name: 'hw_version', type: 'smallint', nullable: true })
  hwVersion!: number | null;

  @Column({ name: 'fw_version', type: 'smallint', nullable: true })
  fwVersion!: number | null;

  @Column({ name: 'device_id', type: 'int', nullable: true })
  deviceId!: number | null;

  @Column({
    name: 'registration_status',
    type: 'enum',
    enum: DeviceRegistrationStatus,
    default: DeviceRegistrationStatus.PENDING,
  })
  registrationStatus!: DeviceRegistrationStatus;

  @Column({ name: 'first_seen', type: 'timestamptz' })
  firstSeen!: Date;

  @Column({ name: 'last_seen', type: 'timestamptz' })
  lastSeen!: Date;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive!: boolean;

  @Column({ name: 'has_can', type: 'boolean', default: false })
  hasCan!: boolean;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;

  @ManyToOne(() => Tenant, (tenant) => tenant.devices, { nullable: true })
  @JoinColumn({ name: 'tenant_id' })
  tenant!: Tenant | null;

  @OneToMany(() => Telemetry, (telemetry) => telemetry.device)
  telemetry!: Telemetry[];

  @OneToMany(() => AlertEvent, (alertEvent) => alertEvent.device)
  alertEvents!: AlertEvent[];

  @OneToMany(() => ConnectionLog, (connectionLog) => connectionLog.device)
  connectionLogs!: ConnectionLog[];
}
