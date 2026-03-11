import { Resolver, Query, Args } from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import { TripsService } from './trips.service';
import { OperationsService } from '../operations/operations.service';
import { TripConnection, SankeyData } from './types/trip.types';
import { TripsFilterInput } from './types/trip.inputs';
import { ReadPermissionGuard } from '../geofences/guards/permission.guard';

@Resolver()
export class TripsResolver {
  constructor(
    private readonly tripsService: TripsService,
    private readonly operationsService: OperationsService,
  ) {}

  @Query(() => TripConnection, { name: 'trips' })
  @UseGuards(ReadPermissionGuard)
  async getTrips(@Args('input') input: TripsFilterInput) {
    // Validate tenant access to the operation
    await this.operationsService.findOne(Number(input.operationId));

    return this.tripsService.getTrips({
      operationId: Number(input.operationId),
      startDate: new Date(input.startDate),
      endDate: new Date(input.endDate),
      vehicleId: input.vehicleId ? Number(input.vehicleId) : undefined,
      limit: input.limit ?? 50,
      offset: input.offset ?? 0,
    });
  }

  @Query(() => SankeyData, { name: 'tripsSankey' })
  @UseGuards(ReadPermissionGuard)
  async getTripsSankey(@Args('input') input: TripsFilterInput) {
    // Validate tenant access to the operation
    await this.operationsService.findOne(Number(input.operationId));

    return this.tripsService.getSankeyData({
      operationId: Number(input.operationId),
      startDate: new Date(input.startDate),
      endDate: new Date(input.endDate),
      vehicleId: input.vehicleId ? Number(input.vehicleId) : undefined,
    });
  }
}
