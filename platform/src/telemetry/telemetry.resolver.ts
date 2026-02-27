import {
  Resolver,
  Query,
  Subscription,
  Args,
  ID,
  ResolveField,
  Parent,
} from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PubSub } from 'graphql-subscriptions';
import { TelemetryService } from './telemetry.service';
import { Telemetry, TelemetryPaginated, Device } from './types/telemetry.types';
import { TelemetryFilter, PaginationInput } from './types/telemetry.inputs';
import { PermissionGuard, RequirePermissions } from '../operations/guards/permission.guard';
import { Permission } from '../common/rbac/permissions';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtPayload } from '../auth/jwt.strategy';
import { Telemetry as TelemetryEntity } from '../entities/telemetry.entity';
import { Device as DeviceEntity } from '../entities/device.entity';

// Create a PubSub instance for subscriptions
const pubSub = new PubSub();

@Resolver(() => Telemetry)
export class TelemetryResolver {
  constructor(
    private readonly telemetryService: TelemetryService,
    @InjectRepository(DeviceEntity) private readonly deviceRepo: Repository<DeviceEntity>,
  ) {}

  // ==================== QUERIES ====================

  @Query(() => TelemetryPaginated, { name: 'telemetry' })
  @UseGuards(PermissionGuard)
  @RequirePermissions(Permission.TELEMETRY_READ)
  async getTelemetry(
    @Args('deviceId', { type: () => ID }) deviceId: number,
    @Args('filter', { nullable: true }) filter?: TelemetryFilter,
    @Args('pagination', { nullable: true }) pagination?: PaginationInput,
  ): Promise<TelemetryPaginated> {
    const result = await this.telemetryService.getTelemetry(deviceId, filter, pagination);
    
    // Convert extendedData from Record<string, unknown> to string for GraphQL
    const items = result.items.map(item => ({
      ...item,
      extendedData: item.extendedData ? JSON.stringify(item.extendedData) : null,
    }));

    return {
      ...result,
      items,
    };
  }

  @Query(() => TelemetryPaginated, { name: 'telemetryHistory' })
  @UseGuards(PermissionGuard)
  @RequirePermissions(Permission.TELEMETRY_READ)
  async getTelemetryHistory(
    @Args('filter') filter: TelemetryFilter,
    @Args('pagination', { nullable: true }) pagination?: PaginationInput,
    @CurrentUser() user?: JwtPayload,
  ): Promise<TelemetryPaginated> {
    const result = await this.telemetryService.getTelemetryHistory(filter, pagination, user);
    
    // Convert extendedData from Record<string, unknown> to string for GraphQL
    const items = result.items.map(item => ({
      ...item,
      extendedData: item.extendedData ? JSON.stringify(item.extendedData) : null,
    }));

    return {
      ...result,
      items,
    };
  }

  // ==================== SUBSCRIPTIONS ====================

  @Subscription(() => Telemetry, {
    name: 'telemetryUpdates',
    filter: (payload, variables) => {
      // Filter by deviceId if specified
      if (variables.deviceId) {
        return payload.telemetryUpdates.deviceId === variables.deviceId;
      }
      return true;
    },
  })
  @UseGuards(PermissionGuard)
  @RequirePermissions(Permission.TELEMETRY_READ)
  telemetryUpdates(
    @Args('deviceId', { type: () => ID, nullable: true }) deviceId?: number,
  ) {
    return pubSub.asyncIterator('telemetryUpdates');
  }

  // ==================== FIELD RESOLVERS ====================

  @ResolveField(() => Device, { nullable: true })
  async device(@Parent() telemetry: TelemetryEntity): Promise<DeviceEntity | null> {
    return this.deviceRepo.findOne({
      where: { id: telemetry.deviceId },
      select: ['id', 'imei', 'isActive', 'registrationStatus'],
    });
  }

  // ==================== HELPER METHODS ====================

  /**
   * Method to publish telemetry updates (to be called from WebSocket gateway)
   */
  static async publishTelemetryUpdate(telemetry: TelemetryEntity): Promise<void> {
    // Convert extendedData for GraphQL
    const telemetryForPubSub = {
      ...telemetry,
      extendedData: telemetry.extendedData ? JSON.stringify(telemetry.extendedData) : null,
    };

    await pubSub.publish('telemetryUpdates', {
      telemetryUpdates: telemetryForPubSub,
    });
  }
}