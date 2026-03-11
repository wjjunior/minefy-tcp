import { Resolver, Query, Mutation, Args, ID } from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import { OperationGeofencesService } from './operation-geofences.service';
import { OperationGeofenceType } from './types/operation-geofence.types';
import { UpdateOperationGeofenceInput } from './types/operation-geofence.inputs';
import { ReadPermissionGuard, PermissionGuard, RequirePermissions } from '../geofences/guards/permission.guard';
import { Permission } from '../common/rbac/permissions';
import { OperationGeofence } from '../entities/operation-geofence.entity';

@Resolver(() => OperationGeofenceType)
export class OperationGeofencesResolver {
  constructor(private readonly service: OperationGeofencesService) {}

  @Query(() => [OperationGeofenceType], { name: 'operationGeofences' })
  @UseGuards(ReadPermissionGuard)
  async getOperationGeofences(
    @Args('operationId', { type: () => ID }) operationId: number,
  ): Promise<OperationGeofence[]> {
    return this.service.findByOperation(operationId);
  }

  @Query(() => [String], { name: 'geofenceTypes' })
  @UseGuards(ReadPermissionGuard)
  async getGeofenceTypes(
    @Args('operationId', { type: () => ID }) operationId: number,
  ): Promise<string[]> {
    return this.service.getTypes(operationId);
  }

  @Mutation(() => OperationGeofenceType, { name: 'updateOperationGeofence' })
  @UseGuards(PermissionGuard)
  @RequirePermissions(Permission.OPERATION_GEOFENCE_UPDATE)
  async updateOperationGeofence(
    @Args('id', { type: () => ID }) id: number,
    @Args('input') input: UpdateOperationGeofenceInput,
  ): Promise<OperationGeofence> {
    return this.service.update(id, {
      name: input.name,
      type: input.type,
      status: input.status,
    });
  }
}
