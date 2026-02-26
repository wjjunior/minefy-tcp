import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, ManyToOne, JoinColumn } from 'typeorm';
import { Tenant } from './tenant.entity';

export enum ContractStatus {
  ACTIVE = 'active',
  EXPIRED = 'expired',
  CANCELLED = 'cancelled',
}

@Entity('contracts')
export class Contract {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ name: 'tenant_id' })
  tenantId!: number;

  @Column({ name: 'start_date' })
  startDate!: string;

  @Column({ name: 'end_date', nullable: true })
  endDate!: string | null;

  @Column({ name: 'retention_days', default: 90 })
  retentionDays!: number;

  @Column({ name: 'max_devices', default: 10 })
  maxDevices!: number;

  @Column({
    type: 'enum',
    enum: ContractStatus,
    default: ContractStatus.ACTIVE,
  })
  status!: ContractStatus;

  @Column({ nullable: true })
  notes!: string | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;

  @ManyToOne(() => Tenant, (tenant: Tenant) => tenant.contracts)
  @JoinColumn({ name: 'tenant_id' })
  tenant!: Tenant;
}
