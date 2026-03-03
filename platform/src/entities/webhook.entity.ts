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

export enum WebhookStatus {
  ACTIVE = 'active',
  INACTIVE = 'inactive',
}

@Entity({ name: 'webhooks' })
export class Webhook {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ name: 'operation_id', type: 'int' })
  operationId!: number;

  @Column({ type: 'varchar', length: 255 })
  url!: string;

  @Column({ name: 'secret_key', type: 'varchar', length: 255 })
  secretKey!: string;

  @Column({ type: 'simple-array', nullable: true })
  events!: string[] | null;

  @Column({
    type: 'enum',
    enum: WebhookStatus,
    default: WebhookStatus.ACTIVE,
  })
  status!: WebhookStatus;

  @Column({ name: 'retry_count', type: 'int', default: 3 })
  retryCount!: number;

  @Column({ name: 'last_used_at', type: 'timestamptz', nullable: true })
  lastUsedAt!: Date | null;

  @Column({ name: 'failure_count', type: 'int', default: 0 })
  failureCount!: number;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;

  @ManyToOne(() => Operation, (operation) => operation.webhooks)
  @JoinColumn({ name: 'operation_id' })
  operation!: Operation;
}
