import { Controller, Get } from '@nestjs/common';
import { TelemetryGateway } from './telemetry.gateway';

interface WebSocketMetrics {
  namespaces: {
    [namespace: string]: {
      connectedClients: number;
      rooms: string[];
    };
  };
  uptime: number;
}

@Controller('websocket')
export class WebSocketMetricsController {
  private startTime: number;

  constructor(private telemetryGateway: TelemetryGateway) {
    this.startTime = Date.now();
  }

  @Get('metrics')
  getMetrics(): WebSocketMetrics {
    const namespaces: { [key: string]: { connectedClients: number; rooms: string[] } } = {};

    // Get metrics from Socket.io server
    if (this.telemetryGateway.server) {
      const server = this.telemetryGateway.server;

      // Iterate over namespaces
      server._nsps.forEach((namespace, namespaceName) => {
        const sockets = Array.from(namespace.sockets.values());
        const rooms = new Set<string>();

        // Collect all rooms
        sockets.forEach((socket) => {
          socket.rooms.forEach((room) => {
            // Exclude socket's own room (same as socket.id)
            if (room !== socket.id) {
              rooms.add(room);
            }
          });
        });

        namespaces[namespaceName] = {
          connectedClients: sockets.length,
          rooms: Array.from(rooms),
        };
      });
    }

    return {
      namespaces,
      uptime: Date.now() - this.startTime,
    };
  }

  @Get('health')
  getHealth() {
    const metrics = this.getMetrics();
    const totalClients = Object.values(metrics.namespaces).reduce(
      (sum, ns) => sum + ns.connectedClients,
      0,
    );

    return {
      status: 'ok',
      websocket: {
        enabled: true,
        connectedClients: totalClients,
        uptime: metrics.uptime,
      },
    };
  }
}
