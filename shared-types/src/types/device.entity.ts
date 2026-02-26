import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, ManyToOne, JoinColumn, OneToMany } from 'typeorm';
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

@Entity('devices')
export class Device {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ unique: true })
  imei!: string;

  @Column({ name: 'tenant_id', nullable: true })
  tenantId!: number | null;

  @Column({ name: 'hw_version', nullable: true })
  hwVersion!: number | null;

  @Column({ name: 'fw_version', nullable: true })
  fwVersion!: number | null;

  @Column({ name: 'device_id', nullable: true })
  deviceId!: number | null;

  @Column({
    name: 'registration_status',
    type: 'enum',
    enum: DeviceRegistrationStatus,
    default: DeviceRegistrationStatus.PENDING,
  })
  registrationStatus!: DeviceRegistrationStatus;

  @Column({ name: 'first_seen' })
  firstSeen!: Date;

  @Column({ name: 'last_seen' })
  lastSeen!: Date;

  @Column({ name: 'is_active', default: true })
  isActive!: boolean;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;

  @ManyToOne(() => Tenant, (tenant: Tenant) => tenant.devices, { nullable: true })
  @JoinColumn({ name: 'tenant_id' })
  tenant!: Tenant | null;

  @OneToMany(() => Telemetry, (telemetry: Telemetry) => telemetry.device)
  telemetry!: Telemetry[];

  @OneToMany(() => AlertEvent, (alertEvent: AlertEvent) => alertEvent.device)
  alertEvents!: AlertEvent[];

  @OneToMany(() => ConnectionLog, (connectionLog: ConnectionLog) => connectionLog.device)
  connectionLogs!: ConnectionLog[];
}
