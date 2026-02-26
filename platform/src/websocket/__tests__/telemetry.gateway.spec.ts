import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { TelemetryGateway } from '../telemetry.gateway';
import { Server, Socket } from 'socket.io';
import { JwtPayload } from '../../auth/jwt.strategy';

interface AuthenticatedSocket extends Socket {
  user?: JwtPayload;
}

describe('TelemetryGateway', () => {
  let gateway: TelemetryGateway;
  let jwtService: JwtService;
  const JWT_SECRET = 'test-secret';

  const createMockSocket = (token?: string, overrides?: Partial<Socket>): Socket => {
    const rooms = new Set<string>();
    return {
      id: `socket-${Math.random().toString(36).slice(2, 8)}`,
      handshake: {
        auth: { token },
        headers: {},
      },
      join: jest.fn((room: string) => rooms.add(room)),
      emit: jest.fn(),
      disconnect: jest.fn(),
      rooms,
      ...overrides,
    } as unknown as Socket;
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TelemetryGateway,
        {
          provide: JwtService,
          useValue: new JwtService({ secret: JWT_SECRET }),
        },
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string, def?: string) => {
              if (key === 'REDIS_URL') return 'redis://localhost:6379/0';
              if (key === 'JWT_SECRET') return JWT_SECRET;
              return def;
            }),
            getOrThrow: jest.fn((key: string) => {
              if (key === 'JWT_SECRET') return JWT_SECRET;
              throw new Error(`Missing ${key}`);
            }),
          },
        },
      ],
    }).compile();

    gateway = module.get<TelemetryGateway>(TelemetryGateway);
    jwtService = module.get<JwtService>(JwtService);

    // Mock the server
    const mockServer = {
      to: jest.fn().mockReturnThis(),
      emit: jest.fn(),
    };
    gateway.server = mockServer as unknown as Server;
  });

  function signToken(payload: Record<string, unknown>): string {
    return jwtService.sign(payload, { secret: JWT_SECRET });
  }

  describe('handleConnection', () => {
    it('should accept valid JWT and join tenant room', () => {
      const token = signToken({
        sub: 1,
        tenantId: 10,
        role: 'admin',
        email: 'a@b.com',
        type: 'access',
      });
      const socket = createMockSocket(token);

      gateway.handleConnection(socket);

      expect(socket.disconnect).not.toHaveBeenCalled();
      expect(socket.join).toHaveBeenCalledWith('tenant:10');
      expect(((socket as unknown) as AuthenticatedSocket).user?.tenantId).toBe(10);
    });

    it('should reject connection with missing token', () => {
      const socket = createMockSocket(undefined);

      gateway.handleConnection(socket);

      expect(socket.emit).toHaveBeenCalledWith('error', {
        message: 'Authentication required',
      });
      expect(socket.disconnect).toHaveBeenCalledWith(true);
    });

    it('should reject connection with invalid token', () => {
      const socket = createMockSocket('invalid-token');

      gateway.handleConnection(socket);

      expect(socket.emit).toHaveBeenCalledWith('error', {
        message: 'Invalid or expired token',
      });
      expect(socket.disconnect).toHaveBeenCalledWith(true);
    });

    it('should reject expired token', () => {
      const token = jwtService.sign(
        { sub: 1, tenantId: 1, role: 'admin', email: 'a@b.com', type: 'access' },
        { secret: JWT_SECRET, expiresIn: '0s' },
      );
      // Token is immediately expired
      const socket = createMockSocket(token);

      gateway.handleConnection(socket);

      expect(socket.disconnect).toHaveBeenCalledWith(true);
    });
  });

  describe('multi-tenant filtering', () => {
    it('should forward telemetry to matching tenant only', () => {
      const message = JSON.stringify({
        event: 'telemetry:received',
        timestamp: new Date().toISOString(),
        device_id: 1,
        imei: '123456789012345',
        tenant_id: 10,
        record_count: 1,
        data: { latitude: -23.5, longitude: -46.6 },
      });

      // Access private method
      ((gateway as unknown) as { handleRedisMessage: (msg: string) => void }).handleRedisMessage(message);

      expect(gateway.server.to).toHaveBeenCalledWith('tenant:10');
      expect(gateway.server.emit).toHaveBeenCalledWith(
        'telemetry:update',
        expect.objectContaining({ tenant_id: 10 }),
      );
    });

    it('should NOT forward telemetry with no tenant_id', () => {
      const message = JSON.stringify({
        event: 'telemetry:received',
        timestamp: new Date().toISOString(),
        device_id: 1,
        imei: '123456789012345',
        tenant_id: null,
        record_count: 1,
        data: {},
      });

      ((gateway as unknown) as { handleRedisMessage: (msg: string) => void }).handleRedisMessage(message);

      expect(gateway.server.to).not.toHaveBeenCalled();
    });

    it('user A (tenant 1) should NOT receive data for tenant 2', () => {
      // This test verifies room-based isolation
      const tokenA = signToken({ sub: 1, tenantId: 1, role: 'viewer', email: 'a@test.com', type: 'access' });
      const tokenB = signToken({ sub: 2, tenantId: 2, role: 'viewer', email: 'b@test.com', type: 'access' });

      const socketA = createMockSocket(tokenA);
      const socketB = createMockSocket(tokenB);

      gateway.handleConnection(socketA);
      gateway.handleConnection(socketB);

      // User A joined tenant:1, User B joined tenant:2
      expect(socketA.join).toHaveBeenCalledWith('tenant:1');
      expect(socketB.join).toHaveBeenCalledWith('tenant:2');

      // When telemetry for tenant 2 comes in, it goes to tenant:2 room only
      const message = JSON.stringify({
        event: 'telemetry:received',
        tenant_id: 2,
        device_id: 1,
        imei: 'x',
        record_count: 1,
        data: {},
      });

      ((gateway as unknown) as { handleRedisMessage: (msg: string) => void }).handleRedisMessage(message);

      // Only sent to tenant:2 room, user A (in tenant:1) won't get it
      expect(gateway.server.to).toHaveBeenCalledWith('tenant:2');
      expect(gateway.server.to).not.toHaveBeenCalledWith('tenant:1');
    });
  });
});
