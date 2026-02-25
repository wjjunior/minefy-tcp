/**
 * Device Simulator - Publishes telemetry events to Redis
 * 
 * Simulates 50 devices sending telemetry data through Redis
 * (mimicking the Ingestor's behavior)
 */

import Redis from 'ioredis';

interface SimulatorConfig {
  redisHost: string;
  redisPort: number;
  deviceCount: number;
  messagesPerSecond: number;
  operationId: string;
}

interface TelemetryEvent {
  device_id: string;
  timestamp: string;
  lat: number;
  lon: number;
  speed: number;
  satellites: number;
  fuel: number;
  rpm: number;
}

export class DeviceSimulator {
  private redis: Redis;
  private config: SimulatorConfig;
  private devices: string[] = [];
  private isRunning = false;
  private messagesSent = 0;
  private startTime: number = 0;

  constructor(config: SimulatorConfig) {
    this.config = config;
    this.redis = new Redis({
      host: config.redisHost,
      port: config.redisPort,
    });

    // Generate device IDs
    for (let i = 0; i < config.deviceCount; i++) {
      this.devices.push(`device-${i.toString().padStart(3, '0')}`);
    }
  }

  async start(): Promise<void> {
    console.log(`[DeviceSimulator] Starting simulation with ${this.config.deviceCount} devices`);
    console.log(`[DeviceSimulator] Target: ${this.config.messagesPerSecond} messages/second`);
    
    this.isRunning = true;
    this.startTime = Date.now();

    // Connect events
    const connectPromises = this.devices.slice(0, 10).map((deviceId, index) =>
      this.publishDeviceConnected(deviceId, index * 100)
    );
    await Promise.all(connectPromises);

    // Start sending telemetry
    this.sendTelemetryLoop();

    console.log('[DeviceSimulator] Simulation started');
  }

  private async sendTelemetryLoop(): Promise<void> {
    const intervalMs = 1000 / this.config.messagesPerSecond;
    let deviceIndex = 0;

    const sendNext = async () => {
      if (!this.isRunning) return;

      const deviceId = this.devices[deviceIndex % this.devices.length];
      await this.publishTelemetry(deviceId);
      
      deviceIndex++;
      setTimeout(sendNext, intervalMs);
    };

    sendNext();
  }

  private async publishTelemetry(deviceId: string): Promise<void> {
    const event: TelemetryEvent = {
      device_id: deviceId,
      timestamp: new Date().toISOString(),
      lat: -23.5505 + (Math.random() - 0.5) * 0.1,
      lon: -46.6333 + (Math.random() - 0.5) * 0.1,
      speed: Math.random() * 80,
      satellites: Math.floor(Math.random() * 12) + 4,
      fuel: Math.random() * 100,
      rpm: Math.random() * 3000,
    };

    try {
      await this.redis.publish('telemetry:received', JSON.stringify(event));
      this.messagesSent++;
    } catch (error) {
      console.error(`[DeviceSimulator] Error publishing telemetry:`, error);
    }
  }

  private async publishDeviceConnected(deviceId: string, delayMs: number = 0): Promise<void> {
    if (delayMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }

    const event = {
      device_id: deviceId,
      timestamp: new Date().toISOString(),
      ip_address: `192.168.1.${Math.floor(Math.random() * 255)}`,
    };

    await this.redis.publish('device:connected', JSON.stringify(event));
    console.log(`[DeviceSimulator] Device connected: ${deviceId}`);
  }

  stop(): void {
    console.log('[DeviceSimulator] Stopping simulation...');
    this.isRunning = false;
    
    const elapsedSec = (Date.now() - this.startTime) / 1000;
    const avgMsgPerSec = this.messagesSent / elapsedSec;
    
    console.log(`[DeviceSimulator] Stopped`);
    console.log(`[DeviceSimulator] Messages sent: ${this.messagesSent}`);
    console.log(`[DeviceSimulator] Average rate: ${avgMsgPerSec.toFixed(2)} msg/s`);
    
    this.redis.disconnect();
  }

  getStats() {
    const elapsedSec = (Date.now() - this.startTime) / 1000;
    return {
      messagesSent: this.messagesSent,
      elapsedSec,
      avgMsgPerSec: this.messagesSent / elapsedSec,
    };
  }
}

// CLI usage
if (require.main === module) {
  const config: SimulatorConfig = {
    redisHost: process.env.REDIS_HOST || 'localhost',
    redisPort: parseInt(process.env.REDIS_PORT || '6379'),
    deviceCount: 50,
    messagesPerSecond: 50, // 50 devices * 1 msg/sec = 50 msg/s
    operationId: 'operation-test',
  };

  const simulator = new DeviceSimulator(config);

  simulator.start().catch(console.error);

  // Stop after 60 seconds
  setTimeout(() => {
    simulator.stop();
    process.exit(0);
  }, 60000);

  // Print stats every 5 seconds
  setInterval(() => {
    const stats = simulator.getStats();
    console.log(
      `[Stats] Messages: ${stats.messagesSent} | Rate: ${stats.avgMsgPerSec.toFixed(2)} msg/s`,
    );
  }, 5000);
}
