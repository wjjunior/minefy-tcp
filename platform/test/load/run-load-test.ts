/**
 * Load Test Orchestrator
 * 
 * Runs both device and client simulators and collects metrics
 */

import { DeviceSimulator } from './device-simulator';
import { ClientSimulator } from './client-simulator';

interface LoadTestConfig {
  redisHost: string;
  redisPort: number;
  serverUrl: string;
  deviceCount: number;
  clientCount: number;
  messagesPerSecond: number;
  operationId: string;
  durationSeconds: number;
}

class LoadTestOrchestrator {
  private config: LoadTestConfig;
  private deviceSimulator: DeviceSimulator;
  private clientSimulator: ClientSimulator;

  constructor(config: LoadTestConfig) {
    this.config = config;
    
    this.deviceSimulator = new DeviceSimulator({
      redisHost: config.redisHost,
      redisPort: config.redisPort,
      deviceCount: config.deviceCount,
      messagesPerSecond: config.messagesPerSecond,
      operationId: config.operationId,
    });

    this.clientSimulator = new ClientSimulator({
      serverUrl: config.serverUrl,
      clientCount: config.clientCount,
      operationId: config.operationId,
    });
  }

  async run(): Promise<void> {
    console.log('═══════════════════════════════════════════════════════════════');
    console.log('  MINEFY TCP - WebSocket Load Test (MNY-84)');
    console.log('═══════════════════════════════════════════════════════════════');
    console.log(`  Devices:         ${this.config.deviceCount}`);
    console.log(`  Clients:         ${this.config.clientCount}`);
    console.log(`  Target Rate:     ${this.config.messagesPerSecond} msg/s`);
    console.log(`  Duration:        ${this.config.durationSeconds}s`);
    console.log(`  Redis:           ${this.config.redisHost}:${this.config.redisPort}`);
    console.log(`  Server:          ${this.config.serverUrl}`);
    console.log('═══════════════════════════════════════════════════════════════');
    console.log('');

    // Step 1: Connect clients
    console.log('[Orchestrator] Step 1: Connecting clients...');
    await this.clientSimulator.start();
    await this.sleep(2000); // Wait 2 seconds for clients to stabilize

    // Step 2: Start device simulator
    console.log('[Orchestrator] Step 2: Starting device simulator...');
    await this.deviceSimulator.start();
    console.log('');
    console.log('[Orchestrator] Load test running...');
    console.log('');

    // Step 3: Run for configured duration
    const statsInterval = setInterval(() => {
      this.printStats();
    }, 5000);

    await this.sleep(this.config.durationSeconds * 1000);

    // Step 4: Stop simulators
    clearInterval(statsInterval);
    console.log('');
    console.log('[Orchestrator] Stopping simulators...');
    this.deviceSimulator.stop();
    this.clientSimulator.stop();

    console.log('');
    console.log('═══════════════════════════════════════════════════════════════');
    console.log('  Load Test Complete');
    console.log('═══════════════════════════════════════════════════════════════');
  }

  private printStats(): void {
    const deviceStats = this.deviceSimulator.getStats();
    const clientStats = this.clientSimulator.getStats();

    console.log(
      `[Stats] ` +
      `Devices: ${deviceStats.messagesSent} msgs (${deviceStats.avgMsgPerSec.toFixed(1)} msg/s) | ` +
      `Clients: ${clientStats.connectedClients} connected, ${clientStats.messagesReceived} msgs (${clientStats.throughput.toFixed(1)} msg/s) | ` +
      `Latency P95: ${clientStats.latency.p95.toFixed(0)}ms`,
    );
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}

// CLI usage
if (require.main === module) {
  const config: LoadTestConfig = {
    redisHost: process.env.REDIS_HOST || 'localhost',
    redisPort: parseInt(process.env.REDIS_PORT || '6379'),
    serverUrl: process.env.SERVER_URL || 'http://localhost:3000',
    deviceCount: parseInt(process.env.DEVICE_COUNT || '50'),
    clientCount: parseInt(process.env.CLIENT_COUNT || '100'),
    messagesPerSecond: parseInt(process.env.MESSAGES_PER_SECOND || '50'),
    operationId: process.env.OPERATION_ID || 'operation-test',
    durationSeconds: parseInt(process.env.DURATION_SECONDS || '60'),
  };

  const orchestrator = new LoadTestOrchestrator(config);

  orchestrator.run().then(() => {
    process.exit(0);
  }).catch((error) => {
    console.error('[Orchestrator] Load test failed:', error);
    process.exit(1);
  });
}
