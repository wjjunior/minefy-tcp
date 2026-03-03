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

export enum EmailTemplateStatus {
  ACTIVE = 'active',
  INACTIVE = 'inactive',
}

@Entity({ name: 'email_templates' })
export class EmailTemplate {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ name: 'operation_id', type: 'int' })
  operationId!: number;

  @Column({ type: 'varchar', length: 100 })
  name!: string;

  @Column({ type: 'varchar', length: 200 })
  subject!: string;

  @Column({ type: 'text' })
  htmlContent!: string;

  @Column({ type: 'text', nullable: true })
  textContent!: string | null;

  @Column({
    type: 'enum',
    enum: EmailTemplateStatus,
    default: EmailTemplateStatus.ACTIVE,
  })
  status!: EmailTemplateStatus;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;

  @ManyToOne(() => Operation, (operation) => operation.emailTemplates)
  @JoinColumn({ name: 'operation_id' })
  operation!: Operation;
}
