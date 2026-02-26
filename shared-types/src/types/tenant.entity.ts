import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, OneToMany } from 'typeorm';
import { Contract } from './contract.entity';
import { Operation } from './operation.entity';
import { User } from './user.entity';
import { Device } from './device.entity';

export enum TenantStatus {
  ACTIVE = 'active',
  SUSPENDED = 'suspended',
  CANCELLED = 'cancelled',
}

@Entity('tenants')
export class Tenant {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column()
  name!: string;

  @Column({ unique: true })
  cnpj!: string;

  @Column()
  email!: string;

  @Column({ nullable: true })
  phone!: string | null;

  @Column({ nullable: true })
  logo!: string | null;

  @Column({
    type: 'enum',
    enum: TenantStatus,
    default: TenantStatus.ACTIVE,
  })
  status!: TenantStatus;

  @Column({ type: 'jsonb', nullable: true })
  settings!: Record<string, unknown> | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;

  @OneToMany(() => Contract, (contract: Contract) => contract.tenant)
  contracts!: Contract[];

  @OneToMany(() => Operation, (operation: Operation) => operation.tenant)
  operations!: Operation[];

  @OneToMany(() => User, (user: User) => user.tenant)
  users!: User[];

  @OneToMany(() => Device, (device: Device) => device.tenant)
  devices!: Device[];
}
