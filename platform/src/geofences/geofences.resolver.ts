import { Resolver, Query, Mutation, Args, ID } from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import { GeofencesService } from './geofences.service';
import { Geofence } from './types/geofence.types';
import { CreateGeofenceInput, UpdateGeofenceInput } from './types/geofence.inputs';
import { PermissionGuard, ReadPermissionGuard, RequirePermissions } from './guards/permission.guard';
import { Permission } from '../common/rbac/permissions';
import { Geofence as GeofenceEntity } from '../entities/geofence.entity';

/**
 * Geofences GraphQL Resolver
 * 
 * Queries:
 * - geofences(operationId: ID!): [Geofence!]!
 * - geofence(id: ID!): Geofence
 * 
 * Mutations:
 * - createGeofence(input: CreateGeofenceInput!): Geofence!
 * - updateGeofence(id: ID!, input: UpdateGeofenceInput!): Geofence!
 * - deleteGeofence(id: ID!): Boolean!
 */
@Resolver(() => Geofence)
export class GeofencesResolver {
  constructor(private readonly geofencesService: GeofencesService) {}

  /**
   * Query: Get all geofences for an operation
   * Accessible by: viewer, operator, admin, owner
   */
  @Query(() => [Geofence], { name: 'geofences' })
  @UseGuards(ReadPermissionGuard)
  async getGeofences(
    @Args('operationId', { type: () => ID }) operationId: number,
  ): Promise<GeofenceEntity[]> {
    return this.geofencesService.findByOperation(operationId);
  }

  /**
   * Query: Get a single geofence by ID
   * Accessible by: viewer, operator, admin, owner
   */
  @Query(() => Geofence, { name: 'geofence', nullable: true })
  @UseGuards(ReadPermissionGuard)
  async getGeofence(
    @Args('id', { type: () => ID }) id: number,
  ): Promise<GeofenceEntity> {
    return this.geofencesService.findOne(id);
  }

  /**
   * Mutation: Create a new geofence
   * Accessible by: admin, owner
   * Validation:
   * - Geometry must be valid GeoJSON
   * - Color must be hex format
   * - Operation must exist and belong to user's tenant
   */
  @Mutation(() => Geofence, { name: 'createGeofence' })
  @UseGuards(PermissionGuard)
  @RequirePermissions(Permission.GEOFENCE_CREATE)
  async createGeofence(
    @Args('input') input: CreateGeofenceInput,
  ): Promise<GeofenceEntity> {
    return this.geofencesService.create({
      operationId: Number(input.operationId),
      name: input.name,
      type: input.type,
      geometry: input.geometry as unknown as any,
      color: input.color,
      triggerOn: input.triggerOn,
      activeHours: input.activeHours as Record<string, unknown> | undefined,
      vehicleIds: input.vehicleIds?.map((id) => Number(id)),
      status: input.status,
    });
  }

  /**
   * Mutation: Update an existing geofence
   * Accessible by: admin, owner
   */
  @Mutation(() => Geofence, { name: 'updateGeofence' })
  @UseGuards(PermissionGuard)
  @RequirePermissions(Permission.GEOFENCE_UPDATE)
  async updateGeofence(
    @Args('id', { type: () => ID }) id: number,
    @Args('input') input: UpdateGeofenceInput,
  ): Promise<GeofenceEntity> {
    const updateData: {
      name?: string;
      type?: GeofenceEntity['type'];
      geometry?: unknown;
      color?: string;
      triggerOn?: GeofenceEntity['triggerOn'];
      activeHours?: Record<string, unknown>;
      vehicleIds?: number[];
      status?: GeofenceEntity['status'];
    } = {};

    if (input.name !== undefined) updateData.name = input.name;
    if (input.type !== undefined) updateData.type = input.type;
    if (input.geometry !== undefined) updateData.geometry = input.geometry as unknown as any;
    if (input.color !== undefined) updateData.color = input.color;
    if (input.triggerOn !== undefined) updateData.triggerOn = input.triggerOn;
    if (input.activeHours !== undefined) updateData.activeHours = input.activeHours as Record<string, unknown>;
    if (input.vehicleIds !== undefined) updateData.vehicleIds = input.vehicleIds.map((id) => Number(id));
    if (input.status !== undefined) updateData.status = input.status;

    return this.geofencesService.update(id, updateData);
  }

  /**
   * Mutation: Delete a geofence
   * Accessible by: admin, owner
   * Returns: Boolean indicating success
   */
  @Mutation(() => Boolean, { name: 'deleteGeofence' })
  @UseGuards(PermissionGuard)
  @RequirePermissions(Permission.GEOFENCE_DELETE)
  async deleteGeofence(
    @Args('id', { type: () => ID }) id: number,
  ): Promise<boolean> {
    return this.geofencesService.remove(id);
  }
}
