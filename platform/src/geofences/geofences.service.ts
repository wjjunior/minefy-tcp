import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  Geofence,
  GeofenceType,
  GeofenceTriggerOn,
  GeofenceStatus,
} from '../entities/geofence.entity';
import { Operation } from '../entities/operation.entity';
import { TenantContext } from '../common/tenant/tenant.context';
import { CreateGeofenceDto } from './dto/create-geofence.dto';
import { UpdateGeofenceDto } from './dto/update-geofence.dto';

/**
 * Validate GeoJSON geometry structure
 */
function isValidGeoJSON(geometry: unknown): boolean {
  if (!geometry || typeof geometry !== 'object') return false;
  const geo = geometry as { type?: string; coordinates?: unknown };
  if (!geo.type || typeof geo.type !== 'string') return false;
  if (!geo.coordinates) return false;
  
  const validTypes = ['Point', 'LineString', 'Polygon', 'MultiPoint', 'MultiLineString', 'MultiPolygon'];
  return validTypes.includes(geo.type);
}

/**
 * Validate hex color format
 */
function isValidHexColor(color: string): boolean {
  return /^#[0-9A-Fa-f]{6}$/.test(color);
}

@Injectable()
export class GeofencesService {
  constructor(
    @InjectRepository(Geofence)
    private readonly geofenceRepo: Repository<Geofence>,
    @InjectRepository(Operation)
    private readonly opRepo: Repository<Operation>,
  ) {}

  /**
   * Create a new geofence
   */
  async create(dto: CreateGeofenceDto): Promise<Geofence> {
    // Validate operation exists
    const operation = await this.opRepo.findOne({
      where: { id: dto.operationId },
    });
    if (!operation) {
      throw new NotFoundException('Operation not found');
    }

    // Multi-tenant check: ensure operation belongs to user's tenant
    if (!TenantContext.isSuperAdmin()) {
      const tenantId = TenantContext.getTenantId();
      if (tenantId == null || operation.tenantId !== tenantId) {
        throw new ForbiddenException('Not allowed');
      }
    }

    // Validate geometry
    if (!isValidGeoJSON(dto.geometry)) {
      throw new BadRequestException('Invalid GeoJSON geometry');
    }

    // Validate color format
    if (!isValidHexColor(dto.color)) {
      throw new BadRequestException('Color must be a valid hex color (e.g., #FF0000)');
    }

    const geofence = this.geofenceRepo.create();
    geofence.operationId = dto.operationId;
    geofence.name = dto.name;
    geofence.type = dto.type;
    geofence.geometry = dto.geometry;
    geofence.color = dto.color;
    geofence.triggerOn = dto.triggerOn;
    geofence.activeHours = dto.activeHours ?? null;
    geofence.vehicleIds = dto.vehicleIds ?? null;
    geofence.status = dto.status ?? GeofenceStatus.ACTIVE;

    try {
      return await this.geofenceRepo.save(geofence);
    } catch (err) {
      throw new BadRequestException('Failed to create geofence');
    }
  }

  /**
   * Find all geofences for an operation
   */
  async findByOperation(operationId: number): Promise<Geofence[]> {
    // Validate operation exists
    const operation = await this.opRepo.findOne({
      where: { id: operationId },
    });
    if (!operation) {
      throw new NotFoundException('Operation not found');
    }

    // Multi-tenant check
    if (!TenantContext.isSuperAdmin()) {
      const tenantId = TenantContext.getTenantId();
      if (tenantId == null || operation.tenantId !== tenantId) {
        throw new ForbiddenException('Not allowed');
      }
    }

    return this.geofenceRepo.find({
      where: { operationId },
      order: { createdAt: 'DESC' },
    });
  }

  /**
   * Find a geofence by ID
   */
  async findOne(id: number): Promise<Geofence> {
    const geofence = await this.geofenceRepo.findOne({
      where: { id },
      relations: ['operation'],
    });

    if (!geofence) {
      throw new NotFoundException('Geofence not found');
    }

    // Multi-tenant check
    if (!TenantContext.isSuperAdmin()) {
      const tenantId = TenantContext.getTenantId();
      if (tenantId == null || geofence.operation?.tenantId !== tenantId) {
        throw new ForbiddenException('Not allowed');
      }
    }

    return geofence;
  }

  /**
   * Update a geofence
   */
  async update(id: number, dto: UpdateGeofenceDto): Promise<Geofence> {
    const geofence = await this.geofenceRepo.findOne({
      where: { id },
      relations: ['operation'],
    });

    if (!geofence) {
      throw new NotFoundException('Geofence not found');
    }

    // Multi-tenant check
    if (!TenantContext.isSuperAdmin()) {
      const tenantId = TenantContext.getTenantId();
      if (tenantId == null || geofence.operation?.tenantId !== tenantId) {
        throw new ForbiddenException('Not allowed');
      }
    }

    // Validate geometry if provided
    if (dto.geometry && !isValidGeoJSON(dto.geometry)) {
      throw new BadRequestException('Invalid GeoJSON geometry');
    }

    // Validate color if provided
    if (dto.color && !isValidHexColor(dto.color)) {
      throw new BadRequestException('Color must be a valid hex color (e.g., #FF0000)');
    }

    Object.assign(geofence, dto);
    return this.geofenceRepo.save(geofence);
  }

  /**
   * Delete a geofence
   */
  async remove(id: number): Promise<boolean> {
    const geofence = await this.geofenceRepo.findOne({
      where: { id },
      relations: ['operation'],
    });

    if (!geofence) {
      throw new NotFoundException('Geofence not found');
    }

    // Multi-tenant check
    if (!TenantContext.isSuperAdmin()) {
      const tenantId = TenantContext.getTenantId();
      if (tenantId == null || geofence.operation?.tenantId !== tenantId) {
        throw new ForbiddenException('Not allowed');
      }
    }

    await this.geofenceRepo.remove(geofence);
    return true;
  }
}
