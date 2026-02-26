/**
 * Minefy WebSocket Client Library
 * 
 * Example usage:
 * 
 * import { MinefyWebSocketClient } from './client';
 * 
 * const client = new MinefyWebSocketClient('http://localhost:3000');
 * 
 * client.onTelemetry((data) => {
 *   console.log('Telemetry received:', data);
 * });
 * 
 * client.onDeviceEvent('connected', (data) => {
 *   console.log('Device connected:', data);
 * });
 * 
 * await client.connect();
 * await client.joinOperation('operation-123');
 */

import { io, Socket } from 'socket.io-client';

export interface TelemetryData {
  device_id: string;
  timestamp: string;
  lat: number;
  lon: number;
  speed: number;
  satellites: number;
  fuel?: number;
  rpm?: number;
  [key: string]: string | number | boolean | null | undefined;
}

export interface DeviceConnectedData {
  device_id: string;
  timestamp: string;
  ip_address: string;
}

export interface DeviceDisconnectedData {
  device_id: string;
  timestamp: string;
  duration: number;
  packets_count: number;
}

export interface DeviceRegisteredData {
  device_id: string;
  timestamp: string;
  status: 'pending';
}

export type DeviceEventType = 'connected' | 'disconnected' | 'registered';
export type DeviceEventData =
  | DeviceConnectedData
  | DeviceDisconnectedData
  | DeviceRegisteredData;

export interface MinefyWebSocketClientOptions {
  autoReconnect?: boolean;
  reconnectionDelay?: number;
  reconnectionDelayMax?: number;
  reconnectionAttempts?: number;
}

export class MinefyWebSocketClient {
  private telemetrySocket: Socket | null = null;
  private devicesSocket: Socket | null = null;
  private baseUrl: string;
  private options: MinefyWebSocketClientOptions;
  private currentOperationId: string | null = null;

  constructor(
    baseUrl: string,
    options: MinefyWebSocketClientOptions = {},
  ) {
    this.baseUrl = baseUrl;
    this.options = {
      autoReconnect: true,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      reconnectionAttempts: Infinity,
      ...options,
    };
  }

  /**
   * Connect to WebSocket server
   */
  async connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      // Connect to /telemetry namespace
      this.telemetrySocket = io(`${this.baseUrl}/telemetry`, {
        reconnection: this.options.autoReconnect,
        reconnectionDelay: this.options.reconnectionDelay,
        reconnectionDelayMax: this.options.reconnectionDelayMax,
        reconnectionAttempts: this.options.reconnectionAttempts,
      });

      // Connect to /devices namespace
      this.devicesSocket = io(`${this.baseUrl}/devices`, {
        reconnection: this.options.autoReconnect,
        reconnectionDelay: this.options.reconnectionDelay,
        reconnectionDelayMax: this.options.reconnectionDelayMax,
        reconnectionAttempts: this.options.reconnectionAttempts,
      });

      let telemetryConnected = false;
      let devicesConnected = false;

      const checkBothConnected = () => {
        if (telemetryConnected && devicesConnected) {
          console.log('[MinefyWS] Connected to both namespaces');
          resolve();
        }
      };

      this.telemetrySocket.on('connect', () => {
        console.log('[MinefyWS] Connected to /telemetry');
        telemetryConnected = true;
        checkBothConnected();
      });

      this.devicesSocket.on('connect', () => {
        console.log('[MinefyWS] Connected to /devices');
        devicesConnected = true;
        checkBothConnected();
      });

      this.telemetrySocket.on('connect_error', (error) => {
        console.error('[MinefyWS] Telemetry connection error:', error);
        reject(error);
      });

      this.devicesSocket.on('connect_error', (error) => {
        console.error('[MinefyWS] Devices connection error:', error);
        reject(error);
      });

      this.telemetrySocket.on('disconnect', (reason) => {
        console.warn('[MinefyWS] Disconnected from /telemetry:', reason);
        if (reason === 'io server disconnect') {
          // Reconnect manually if server disconnected the client
          this.telemetrySocket?.connect();
        }
      });

      this.devicesSocket.on('disconnect', (reason) => {
        console.warn('[MinefyWS] Disconnected from /devices:', reason);
        if (reason === 'io server disconnect') {
          this.devicesSocket?.connect();
        }
      });

      this.telemetrySocket.on('reconnect', (attemptNumber) => {
        console.log(`[MinefyWS] Reconnected to /telemetry after ${attemptNumber} attempts`);
        // Re-join operation if we were in one
        if (this.currentOperationId) {
          this.joinOperation(this.currentOperationId);
        }
      });

      this.devicesSocket.on('reconnect', (attemptNumber) => {
        console.log(`[MinefyWS] Reconnected to /devices after ${attemptNumber} attempts`);
        if (this.currentOperationId) {
          this.joinOperation(this.currentOperationId);
        }
      });
    });
  }

  /**
   * Join an operation room to receive telemetry for specific devices
   */
  async joinOperation(operationId: string): Promise<void> {
    this.currentOperationId = operationId;

    return new Promise((resolve, reject) => {
      if (!this.telemetrySocket || !this.devicesSocket) {
        reject(new Error('Not connected. Call connect() first.'));
        return;
      }

      const payload = { operation_id: operationId };
      let telemetryJoined = false;
      let devicesJoined = false;

      const checkBothJoined = () => {
        if (telemetryJoined && devicesJoined) {
          console.log(`[MinefyWS] Joined operation: ${operationId}`);
          resolve();
        }
      };

      this.telemetrySocket.emit('join_operation', payload);
      this.telemetrySocket.once('joined', () => {
        telemetryJoined = true;
        checkBothJoined();
      });

      this.devicesSocket.emit('join_operation', payload);
      this.devicesSocket.once('joined', () => {
        devicesJoined = true;
        checkBothJoined();
      });

      this.telemetrySocket.once('error', reject);
      this.devicesSocket.once('error', reject);

      // Timeout after 5 seconds
      setTimeout(() => {
        if (!telemetryJoined || !devicesJoined) {
          reject(new Error('Timeout joining operation'));
        }
      }, 5000);
    });
  }

  /**
   * Leave an operation room
   */
  async leaveOperation(operationId: string): Promise<void> {
    if (!this.telemetrySocket || !this.devicesSocket) {
      throw new Error('Not connected. Call connect() first.');
    }

    const payload = { operation_id: operationId };
    this.telemetrySocket.emit('leave_operation', payload);
    this.devicesSocket.emit('leave_operation', payload);
    
    if (this.currentOperationId === operationId) {
      this.currentOperationId = null;
    }
  }

  /**
   * Register callback for telemetry data
   */
  onTelemetry(callback: (data: TelemetryData) => void): void {
    if (!this.telemetrySocket) {
      throw new Error('Not connected. Call connect() first.');
    }

    this.telemetrySocket.on('telemetry:received', callback);
  }

  /**
   * Register callback for device events
   */
  onDeviceEvent(
    eventType: DeviceEventType,
    callback: (data: DeviceEventData) => void,
  ): void {
    if (!this.devicesSocket) {
      throw new Error('Not connected. Call connect() first.');
    }

    this.devicesSocket.on(`device:${eventType}`, callback);
  }

  /**
   * Disconnect from WebSocket server
   */
  disconnect(): void {
    this.telemetrySocket?.disconnect();
    this.devicesSocket?.disconnect();
    console.log('[MinefyWS] Disconnected');
  }

  /**
   * Check if connected
   */
  isConnected(): boolean {
    return (
      this.telemetrySocket?.connected === true &&
      this.devicesSocket?.connected === true
    );
  }
}
