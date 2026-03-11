import { Resolver, Query, Args } from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import { TripsService } from './trips.service';
import { TripConnection, SankeyData } from './types/trip.types';
import { TripsFilterInput } from './types/trip.inputs';
import { ReadPermissionGuard } from '../geofences/guards/permission.guard';

@Resolver()
export class TripsResolver {
  constructor(private readonly tripsService: TripsService) {}

  @Query(() => TripConnection, { name: 'trips' })
  @UseGuards(ReadPermissionGuard)
  async getTrips(@Args('input') input: TripsFilterInput) {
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
    return this.tripsService.getSankeyData({
      operationId: Number(input.operationId),
      startDate: new Date(input.startDate),
      endDate: new Date(input.endDate),
      vehicleId: input.vehicleId ? Number(input.vehicleId) : undefined,
    });
  }
}
