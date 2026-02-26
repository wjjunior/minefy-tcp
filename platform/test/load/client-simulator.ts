/**
 * WebSocket Client Simulator
 * 
 * Simulates 100 clients connecting to the WebSocket server
 * and measuring latency and throughput
 */

import { io, Socket } from 'socket.io-client';

interface ClientSimulatorConfig {
  serverUrl: string;
  clientCount: number;
  operationId: string;
}

interface LatencyMetric {
  min: number;
  max: number;
  avg: number;
  p50: number;
  p95: number;
  p99: number;
}

interface TelemetryData {
  timestamp: string;
  device_id: number;
  [key: string]: string | number | boolean | null | undefined;
}

export class ClientSimulator {
  private config: ClientSimulatorConfig;
  private clients: Socket[] = [];
  private messagesReceived = 0;
  private latencies: number[] = [];
  private startTime: number = 0;
  private telemetryTimestamps = new Map<string, number>();

  constructor(config: ClientSimulatorConfig) {
    this.config = config;
  }

  async start(): Promise<void> {
    console.log(`[ClientSimulator] Connecting ${this.config.clientCount} clients...`);
    
    this.startTime = Date.now();

    // Connect clients in batches to avoid overwhelming the server
    const batchSize = 10;
    for (let i = 0; i < this.config.clientCount; i += batchSize) {
      const batch = [];
      for (let j = 0; j < batchSize && i + j < this.config.clientCount; j++) {
        batch.push(this.connectClient(i + j));
      }
      await Promise.all(batch);
      await this.sleep(100); // Small delay between batches
    }

    console.log(`[ClientSimulator] All ${this.config.clientCount} clients connected`);
  }

  private async connectClient(clientId: number): Promise<void> {
    return new Promise((resolve, reject) => {
      // Connect to /telemetry namespace
      const telemetrySocket = io(`${this.config.serverUrl}/telemetry`, {
        transports: ['websocket'],
        reconnection: true,
      });

      telemetrySocket.on('connect', () => {
        // Join operation room
        telemetrySocket.emit('join_operation', {
          operation_id: this.config.operationId,
        });
      });

      telemetrySocket.on('joined', () => {
        // Setup telemetry listener
        telemetrySocket.on('telemetry:received', (data: TelemetryData) => {
          this.handleTelemetryReceived(data);
        });

        this.clients.push(telemetrySocket);
        resolve();
      });

      telemetrySocket.on('connect_error', (error) => {
        console.error(`[ClientSimulator] Client ${clientId} connection error:`, error);
        reject(error);
      });

      // Timeout after 5 seconds
      setTimeout(() => {
        if (!telemetrySocket.connected) {
          reject(new Error(`Client ${clientId} connection timeout`));
        }
      }, 5000);
    });
  }

  private handleTelemetryReceived(data: TelemetryData): void {
    this.messagesReceived++;

    // Calculate latency (server timestamp to now)
    const serverTimestamp = new Date(data.timestamp).getTime();
    const now = Date.now();
    const latency = now - serverTimestamp;

    if (latency >= 0 && latency < 10000) {
      // Only record valid latencies (< 10 seconds)
      this.latencies.push(latency);
    }
  }

  stop(): void {
    console.log('[ClientSimulator] Disconnecting clients...');
    
    for (const client of this.clients) {
      client.disconnect();
    }

    const elapsedSec = (Date.now() - this.startTime) / 1000;
    const throughput = this.messagesReceived / elapsedSec;
    const latencyMetrics = this.calculateLatencyMetrics();

    console.log('[ClientSimulator] Stopped');
    console.log(`[ClientSimulator] Connected clients: ${this.clients.length}`);
    console.log(`[ClientSimulator] Messages received: ${this.messagesReceived}`);
    console.log(`[ClientSimulator] Throughput: ${throughput.toFixed(2)} msg/s`);
    console.log(`[ClientSimulator] Latency metrics:`);
    console.log(`  - Min: ${latencyMetrics.min}ms`);
    console.log(`  - Max: ${latencyMetrics.max}ms`);
    console.log(`  - Avg: ${latencyMetrics.avg.toFixed(2)}ms`);
    console.log(`  - P50: ${latencyMetrics.p50}ms`);
    console.log(`  - P95: ${latencyMetrics.p95}ms`);
    console.log(`  - P99: ${latencyMetrics.p99}ms`);

    // Check SLA
    if (latencyMetrics.p95 < 500) {
      console.log('✅ SLA MET: P95 latency < 500ms');
    } else {
      console.log('❌ SLA FAILED: P95 latency >= 500ms');
    }

    if (throughput >= 50) {
      console.log('✅ SLA MET: Throughput >= 50 msg/s');
    } else {
      console.log('❌ SLA FAILED: Throughput < 50 msg/s');
    }
  }

  private calculateLatencyMetrics(): LatencyMetric {
    if (this.latencies.length === 0) {
      return { min: 0, max: 0, avg: 0, p50: 0, p95: 0, p99: 0 };
    }

    const sorted = [...this.latencies].sort((a, b) => a - b);
    const sum = sorted.reduce((acc, val) => acc + val, 0);

    return {
      min: sorted[0],
      max: sorted[sorted.length - 1],
      avg: sum / sorted.length,
      p50: this.percentile(sorted, 50),
      p95: this.percentile(sorted, 95),
      p99: this.percentile(sorted, 99),
    };
  }

  private percentile(sorted: number[], p: number): number {
    const index = Math.ceil((p / 100) * sorted.length) - 1;
    return sorted[Math.max(0, index)];
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  getStats() {
    const elapsedSec = (Date.now() - this.startTime) / 1000;
    const throughput = this.messagesReceived / elapsedSec;
    const latencyMetrics = this.calculateLatencyMetrics();

    return {
      connectedClients: this.clients.length,
      messagesReceived: this.messagesReceived,
      elapsedSec,
      throughput,
      latency: latencyMetrics,
    };
  }
}

// CLI usage
if (require.main === module) {
  const config: ClientSimulatorConfig = {
    serverUrl: process.env.SERVER_URL || 'http://localhost:3000',
    clientCount: 100,
    operationId: 'operation-test',
  };

  const simulator = new ClientSimulator(config);

  simulator.start().then(() => {
    console.log('[ClientSimulator] All clients connected, listening for telemetry...');
    
    // Stop after 60 seconds
    setTimeout(() => {
      simulator.stop();
      process.exit(0);
    }, 60000);

    // Print stats every 5 seconds
    setInterval(() => {
      const stats = simulator.getStats();
      console.log(
        `[Stats] Clients: ${stats.connectedClients} | ` +
        `Messages: ${stats.messagesReceived} | ` +
        `Throughput: ${stats.throughput.toFixed(2)} msg/s | ` +
        `Latency P95: ${stats.latency.p95.toFixed(0)}ms`,
      );
    }, 5000);
  }).catch((error) => {
    console.error('[ClientSimulator] Failed to start:', error);
    process.exit(1);
  });
}
