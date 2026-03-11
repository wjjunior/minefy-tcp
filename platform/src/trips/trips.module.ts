import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TripAggregation } from '../entities/trip-aggregation.entity';
import { TripsService } from './trips.service';
import { TripsResolver } from './trips.resolver';

@Module({
  imports: [TypeOrmModule.forFeature([TripAggregation])],
  providers: [TripsService, TripsResolver],
  exports: [TripsService],
})
export class TripsModule {}
