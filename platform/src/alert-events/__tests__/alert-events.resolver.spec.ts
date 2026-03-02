import { Test, TestingModule } from '@nestjs/testing';
import { AlertEventsResolver } from '../alert-events.resolver';
import { AlertEventsService } from '../alert-events.service';
import { AlertNotificationService } from '../alert-notification.service';
import { AlertEventPermissionGuard, AlertEventReadPermissionGuard } from '../guards/permission.guard';
import { AlertEvent, AlertEventStatus } from '../../entities/alert-event.entity';
import { JwtPayload } from '../../auth/jwt.strategy';
import { UserRole } from '../../entities/user.entity';
import { NotFoundException, ForbiddenException, BadRequestException } from '@nestjs/common';

describe('AlertEventsResolver', () => {
  let resolver: AlertEventsResolver;
  let service: jest.Mocked<AlertEventsService>;

  const mockAlertEvent: AlertEvent = {
    id: '1',
    alertRuleId: 1,
    vehicleId: 1,
    deviceId: 1,
    position: { type: 'Point', coordinates: [0, 0] },
    triggeredAt: new Date(),
    triggerValue: 'speed: 120',
    status: AlertEventStatus.NEW,
    resolvedBy: null,
    resolvedAt: null,
    notes: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    alertRule: {} as any,
    vehicle: {} as any,
    device: {} as any,
    resolvedByUser: null,
  };

  const mockUser: JwtPayload = {
    sub: 1,
    tenantId: 1,
    role: UserRole.ADMIN,
    email: 'admin@test.com',
    type: 'access',
  };

  const mockService = {
    findAll: jest.fn(),
    findOne: jest.fn(),
    findByVehicle: jest.fn(),
    findByAlertRule: jest.fn(),
    acknowledge: jest.fn(),
    resolve: jest.fn(),
    bulkAcknowledge: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AlertEventsResolver,
        {
          provide: AlertEventsService,
          useValue: mockService,
        },
        {
          provide: AlertNotificationService,
          useValue: {
            notifyNewAlert: jest.fn().mockResolvedValue(undefined),
            notifyAlertAcknowledged: jest.fn().mockResolvedValue(undefined),
            notifyAlertResolved: jest.fn().mockResolvedValue(undefined),
          },
        },
      ],
    })
      .overrideGuard(AlertEventReadPermissionGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(AlertEventPermissionGuard)
      .useValue({ canActivate: () => true })
      .compile();

    resolver = module.get<AlertEventsResolver>(AlertEventsResolver);
    service = module.get(AlertEventsService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('Queries', () => {
    describe('alertEvents', () => {
      it('should return paginated alert events', async () => {
        const mockResponse = {
          items: [mockAlertEvent],
          total: 1,
          page: 1,
          limit: 50,
          hasMore: false,
        };
        service.findAll.mockResolvedValue(mockResponse);

        const result = await resolver.getAlertEvents();

        expect(service.findAll).toHaveBeenCalledWith(undefined, undefined);
        expect(result).toEqual(mockResponse);
      });

      it('should apply filters when provided', async () => {
        const mockResponse = {
          items: [mockAlertEvent],
          total: 1,
          page: 1,
          limit: 50,
          hasMore: false,
        };
        service.findAll.mockResolvedValue(mockResponse);

        const filter = {
          operationId: 1,
          vehicleId: 2,
          alertRuleId: 3,
          status: AlertEventStatus.NEW,
          fromDate: new Date('2025-01-01'),
          toDate: new Date('2025-12-31'),
        };
        const pagination = { page: 1, limit: 25 };

        const result = await resolver.getAlertEvents(filter, pagination);

        expect(service.findAll).toHaveBeenCalledWith(
          {
            operationId: 1,
            vehicleId: 2,
            alertRuleId: 3,
            status: AlertEventStatus.NEW,
            fromDate: filter.fromDate,
            toDate: filter.toDate,
          },
          { page: 1, limit: 25 },
        );
        expect(result).toEqual(mockResponse);
      });
    });

    describe('alertEvent', () => {
      it('should return a single alert event by ID', async () => {
        service.findOne.mockResolvedValue(mockAlertEvent);

        const result = await resolver.getAlertEvent('1');

        expect(service.findOne).toHaveBeenCalledWith('1');
        expect(result).toEqual(mockAlertEvent);
      });

      it('should throw NotFoundException when alert event not found', async () => {
        service.findOne.mockRejectedValue(new NotFoundException());

        await expect(resolver.getAlertEvent('999')).rejects.toThrow(NotFoundException);
      });
    });

    describe('alertEventsByVehicle', () => {
      it('should return alert events for a specific vehicle', async () => {
        const mockResponse = {
          items: [mockAlertEvent],
          total: 1,
          page: 1,
          limit: 50,
          hasMore: false,
        };
        service.findByVehicle.mockResolvedValue(mockResponse);

        const result = await resolver.getAlertEventsByVehicle(1);

        expect(service.findByVehicle).toHaveBeenCalledWith(1, undefined);
        expect(result).toEqual(mockResponse);
      });

      it('should apply pagination when provided', async () => {
        const mockResponse = {
          items: [mockAlertEvent],
          total: 1,
          page: 2,
          limit: 25,
          hasMore: false,
        };
        service.findByVehicle.mockResolvedValue(mockResponse);

        const pagination = { page: 2, limit: 25 };
        const result = await resolver.getAlertEventsByVehicle(1, pagination);

        expect(service.findByVehicle).toHaveBeenCalledWith(1, { page: 2, limit: 25 });
        expect(result).toEqual(mockResponse);
      });
    });

    describe('alertEventsByRule', () => {
      it('should return alert events for a specific alert rule', async () => {
        const mockResponse = {
          items: [mockAlertEvent],
          total: 1,
          page: 1,
          limit: 50,
          hasMore: false,
        };
        service.findByAlertRule.mockResolvedValue(mockResponse);

        const result = await resolver.getAlertEventsByRule(1);

        expect(service.findByAlertRule).toHaveBeenCalledWith(1, undefined);
        expect(result).toEqual(mockResponse);
      });
    });
  });

  describe('Mutations', () => {
    describe('acknowledgeAlertEvent', () => {
      it('should acknowledge an alert event', async () => {
        const acknowledgedEvent = { ...mockAlertEvent, status: AlertEventStatus.ACKNOWLEDGED };
        service.acknowledge.mockResolvedValue(acknowledgedEvent);

        const input = { id: '1', note: 'Acknowledged by operator' };
        const result = await resolver.acknowledgeAlertEvent(input, mockUser);

        expect(service.acknowledge).toHaveBeenCalledWith({
          id: '1',
          userId: mockUser.sub,
          note: 'Acknowledged by operator',
        });
        expect(result).toEqual(acknowledgedEvent);
      });

      it('should acknowledge without note', async () => {
        const acknowledgedEvent = { ...mockAlertEvent, status: AlertEventStatus.ACKNOWLEDGED };
        service.acknowledge.mockResolvedValue(acknowledgedEvent);

        const input = { id: '1' };
        const result = await resolver.acknowledgeAlertEvent(input, mockUser);

        expect(service.acknowledge).toHaveBeenCalledWith({
          id: '1',
          userId: mockUser.sub,
          note: undefined,
        });
        expect(result).toEqual(acknowledgedEvent);
      });
    });

    describe('resolveAlertEvent', () => {
      it('should resolve an alert event', async () => {
        const resolvedEvent = { ...mockAlertEvent, status: AlertEventStatus.RESOLVED };
        service.resolve.mockResolvedValue(resolvedEvent);

        const input = { id: '1', note: 'Resolved - issue fixed' };
        const result = await resolver.resolveAlertEvent(input, mockUser);

        expect(service.resolve).toHaveBeenCalledWith({
          id: '1',
          userId: mockUser.sub,
          note: 'Resolved - issue fixed',
        });
        expect(result).toEqual(resolvedEvent);
      });
    });

    describe('bulkAcknowledgeAlertEvents', () => {
      it('should acknowledge multiple alert events', async () => {
        const acknowledgedEvents = [
          { ...mockAlertEvent, id: '1', status: AlertEventStatus.ACKNOWLEDGED },
          { ...mockAlertEvent, id: '2', status: AlertEventStatus.ACKNOWLEDGED },
        ];
        service.bulkAcknowledge.mockResolvedValue(acknowledgedEvents);

        const input = { ids: ['1', '2'], note: 'Bulk acknowledgment' };
        const result = await resolver.bulkAcknowledgeAlertEvents(input, mockUser);

        expect(service.bulkAcknowledge).toHaveBeenCalledWith({
          ids: ['1', '2'],
          userId: mockUser.sub,
          note: 'Bulk acknowledgment',
        });
        expect(result).toEqual(acknowledgedEvents);
      });
    });
  });

  describe('Error handling', () => {
    it('should handle NotFoundException from service', async () => {
      service.findOne.mockRejectedValue(new NotFoundException('Alert event not found'));

      await expect(resolver.getAlertEvent('999')).rejects.toThrow(NotFoundException);
    });

    it('should handle ForbiddenException from service', async () => {
      service.findOne.mockRejectedValue(new ForbiddenException('Not allowed'));

      await expect(resolver.getAlertEvent('1')).rejects.toThrow(ForbiddenException);
    });

    it('should handle BadRequestException from service', async () => {
      service.acknowledge.mockRejectedValue(new BadRequestException('Already acknowledged'));

      await expect(
        resolver.acknowledgeAlertEvent({ id: '1' }, mockUser),
      ).rejects.toThrow(BadRequestException);
    });
  });
});
