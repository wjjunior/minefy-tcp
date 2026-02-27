import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { GraphQLModule } from '@nestjs/graphql';
import { ApolloDriver, ApolloDriverConfig } from '@nestjs/apollo';
import * as request from 'supertest';
import { DevicesService } from '../devices.service';
import { Device, DeviceRegistrationStatus } from '../../entities/device.entity';
import { UserRole } from '../../entities/user.entity';
import { JwtPayload } from '../../auth/jwt.strategy';

// Mock DevicesService
const mockDevicesService = {
  findAll: jest.fn(),
  findOne: jest.fn(),
  findByVehicle: jest.fn(),
  create: jest.fn(),
  update: jest.fn(),
  delete: jest.fn(),
  getLatestTelemetry: jest.fn(),
};

// Mock Auth/Permissions
jest.mock('../../operations/guards/permission.guard', () => ({
  PermissionGuard: class {
    canActivate = jest.fn().mockReturnValue(true);
  },
  ReadPermissionGuard: class {
    canActivate = jest.fn().mockReturnValue(true);
  },
  RequirePermissions: () => jest.fn(),
}));

describe('Devices GraphQL (e2e)', () => {
  let app: INestApplication;

  const mockCaller: JwtPayload = {
    sub: 1,
    email: 'test@example.com',
    role: UserRole.ADMIN,
    tenantId: 1,
    type: 'access',
  };

  const mockDevice: Device = {
    id: 1,
    imei: '123456789012345',
    tenantId: 1,
    hwVersion: 1,
    fwVersion: 1,
    deviceId: 1001,
    registrationStatus: DeviceRegistrationStatus.ACTIVE,
    firstSeen: new Date('2024-01-01'),
    lastSeen: new Date('2024-01-15'),
    isActive: true,
    createdAt: new Date('2024-01-01'),
    updatedAt: new Date('2024-01-15'),
    tenant: {} as any,
    telemetry: [],
    alertEvents: [],
    connectionLogs: [],
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [
        GraphQLModule.forRoot<ApolloDriverConfig>({
          driver: ApolloDriver,
          autoSchemaFile: true,
          playground: false,
        }),
      ],
      providers: [
        {
          provide: DevicesService,
          useValue: mockDevicesService,
        },
      ],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('devices query', () => {
    const query = `
      query {
        devices {
          id
          imei
          registrationStatus
          isActive
        }
      }
    `;

    it('should return list of devices', async () => {
      mockDevicesService.findAll.mockResolvedValue([mockDevice]);

      return request(app.getHttpServer())
        .post('/graphql')
        .send({ query })
        .expect(200)
        .expect((res) => {
          expect(res.body.data.devices).toHaveLength(1);
          expect(res.body.data.devices[0].imei).toBe(mockDevice.imei);
        });
    });

    it('should return empty array when no devices', async () => {
      mockDevicesService.findAll.mockResolvedValue([]);

      return request(app.getHttpServer())
        .post('/graphql')
        .send({ query })
        .expect(200)
        .expect((res) => {
          expect(res.body.data.devices).toHaveLength(0);
        });
    });
  });

  describe('device query', () => {
    const query = `
      query($id: ID!) {
        device(id: $id) {
          id
          imei
          registrationStatus
          isActive
          tenantId
        }
      }
    `;

    it('should return a single device', async () => {
      mockDevicesService.findOne.mockResolvedValue(mockDevice);

      return request(app.getHttpServer())
        .post('/graphql')
        .send({
          query,
          variables: { id: '1' },
        })
        .expect(200)
        .expect((res) => {
          expect(res.body.data.device.id).toBe('1');
          expect(res.body.data.device.imei).toBe(mockDevice.imei);
        });
    });
  });

  describe('devicesByVehicle query', () => {
    const query = `
      query($vehicleId: ID!) {
        devicesByVehicle(vehicleId: $vehicleId) {
          id
          imei
          registrationStatus
        }
      }
    `;

    it('should return device for vehicle', async () => {
      mockDevicesService.findByVehicle.mockResolvedValue(mockDevice);

      return request(app.getHttpServer())
        .post('/graphql')
        .send({
          query,
          variables: { vehicleId: '1' },
        })
        .expect(200)
        .expect((res) => {
          expect(res.body.data.devicesByVehicle.id).toBe('1');
          expect(res.body.data.devicesByVehicle.imei).toBe(mockDevice.imei);
        });
    });

    it('should return null when no device for vehicle', async () => {
      mockDevicesService.findByVehicle.mockResolvedValue(null);

      return request(app.getHttpServer())
        .post('/graphql')
        .send({
          query,
          variables: { vehicleId: '999' },
        })
        .expect(200)
        .expect((res) => {
          expect(res.body.data.devicesByVehicle).toBeNull();
        });
    });
  });

  describe('createDevice mutation', () => {
    const mutation = `
      mutation($input: CreateDeviceInput!) {
        createDevice(input: $input) {
          id
          imei
          registrationStatus
          isActive
        }
      }
    `;

    it('should create a device', async () => {
      mockDevicesService.create.mockResolvedValue(mockDevice);

      return request(app.getHttpServer())
        .post('/graphql')
        .send({
          query: mutation,
          variables: {
            input: {
              imei: '123456789012345',
              registrationStatus: 'ACTIVE',
            },
          },
        })
        .expect(200)
        .expect((res) => {
          expect(res.body.data.createDevice.imei).toBe(mockDevice.imei);
          expect(res.body.data.createDevice.registrationStatus).toBe('ACTIVE');
        });
    });
  });

  describe('updateDevice mutation', () => {
    const mutation = `
      mutation($id: ID!, $input: UpdateDeviceInput!) {
        updateDevice(id: $id, input: $input) {
          id
          imei
          isActive
        }
      }
    `;

    it('should update a device', async () => {
      const updatedDevice = { ...mockDevice, isActive: false };
      mockDevicesService.update.mockResolvedValue(updatedDevice);

      return request(app.getHttpServer())
        .post('/graphql')
        .send({
          query: mutation,
          variables: {
            id: '1',
            input: {
              isActive: false,
            },
          },
        })
        .expect(200)
        .expect((res) => {
          expect(res.body.data.updateDevice.id).toBe('1');
          expect(res.body.data.updateDevice.isActive).toBe(false);
        });
    });
  });

  describe('deleteDevice mutation', () => {
    const mutation = `
      mutation($id: ID!) {
        deleteDevice(id: $id)
      }
    `;

    it('should delete a device', async () => {
      mockDevicesService.delete.mockResolvedValue(true);

      return request(app.getHttpServer())
        .post('/graphql')
        .send({
          query: mutation,
          variables: { id: '1' },
        })
        .expect(200)
        .expect((res) => {
          expect(res.body.data.deleteDevice).toBe(true);
        });
    });
  });

  describe('field resolvers', () => {
    it('should resolve vehicle field', async () => {
      const queryWithVehicle = `
        query($id: ID!) {
          device(id: $id) {
            id
            vehicle {
              id
              plate
            }
          }
        }
      `;

      mockDevicesService.findOne.mockResolvedValue(mockDevice);

      return request(app.getHttpServer())
        .post('/graphql')
        .send({
          query: queryWithVehicle,
          variables: { id: '1' },
        })
        .expect(200);
    });

    it('should resolve latestTelemetry field', async () => {
      const queryWithTelemetry = `
        query($id: ID!) {
          device(id: $id) {
            id
            latestTelemetry {
              id
              latitude
              longitude
              speed
            }
          }
        }
      `;

      mockDevicesService.findOne.mockResolvedValue(mockDevice);
      mockDevicesService.getLatestTelemetry.mockResolvedValue({
        id: '1',
        latitude: -23.5,
        longitude: -46.6,
        speed: 60,
      });

      return request(app.getHttpServer())
        .post('/graphql')
        .send({
          query: queryWithTelemetry,
          variables: { id: '1' },
        })
        .expect(200);
    });
  });
});
