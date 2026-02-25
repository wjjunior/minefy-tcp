import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { Device } from './device.entity';

@Entity({ name: 'connection_log' })
export class ConnectionLog {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id!: string;

  @Column({ name: 'device_id', type: 'int', nullable: true })
  deviceId!: number | null;

  @Column({ name: 'client_addr', type: 'varchar', length: 45, nullable: true })
  clientAddr!: string | null;

  @Column({ name: 'connected_at', type: 'timestamptz' })
  connectedAt!: Date;

  @Column({ name: 'disconnected_at', type: 'timestamptz', nullable: true })
  disconnectedAt!: Date | null;

  @Column({ name: 'packets_received', type: 'int', default: 0 })
  packetsReceived!: number;

  @Column({ name: 'bytes_received', type: 'bigint', default: 0 })
  bytesReceived!: string;

  @ManyToOne(() => Device, (device) => device.connectionLogs, { nullable: true })
  @JoinColumn({ name: 'device_id' })
  device!: Device | null;
}
