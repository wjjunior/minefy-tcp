import { Entity, PrimaryColumn, Column, ManyToOne, JoinColumn } from 'typeorm';
import { Device } from './device.entity';

@Entity('connection_logs')
export class ConnectionLog {
  @PrimaryColumn()
  id!: string;

  @Column({ name: 'device_id', nullable: true })
  deviceId!: number | null;

  @Column({ name: 'client_addr', nullable: true })
  clientAddr!: string | null;

  @Column({ name: 'connected_at' })
  connectedAt!: Date;

  @Column({ name: 'disconnected_at', nullable: true })
  disconnectedAt!: Date | null;

  @Column({ name: 'packets_received', default: 0 })
  packetsReceived!: number;

  @Column({ name: 'bytes_received', type: 'decimal', precision: 20, scale: 0, default: 0 })
  bytesReceived!: string;

  @ManyToOne(() => Device, (device: Device) => device.connectionLogs, { nullable: true })
  @JoinColumn({ name: 'device_id' })
  device!: Device | null;
}
