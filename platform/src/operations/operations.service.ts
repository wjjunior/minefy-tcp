import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, IsNull } from 'typeorm';
import { Operation, OperationStatus } from '../entities/operation.entity';
import { Vehicle } from '../entities/vehicle.entity';
import { CreateOperationDto } from './dto/create-operation.dto';
import { UpdateOperationDto } from './dto/update-operation.dto';
import { ListOperationsDto } from './dto/list-operation.dto';
import { JwtPayload } from '../auth/jwt.strategy';
import { TenantContext } from '../common/tenant/tenant.context';

// Valid IANA timezone regex pattern (simplified)
const IANA_TIMEZONE_REGEX = /^[A-Za-z_]+\/[A-Za-z_]+(\/[A-Za-z_]+)?$/;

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
 * Validate GeoJSON Point specifically
 */
function isValidGeoJSONPoint(geometry: unknown): boolean {
  if (!isValidGeoJSON(geometry)) return false;
  const geo = geometry as { type: string; coordinates?: number[] };
  if (geo.type !== 'Point') return false;
  if (!Array.isArray(geo.coordinates) || geo.coordinates.length !== 2) return false;
  return geo.coordinates.every((c) => typeof c === 'number');
}

/**
 * Validate GeoJSON Polygon specifically
 */
function isValidGeoJSONPolygon(geometry: unknown): boolean {
  if (!isValidGeoJSON(geometry)) return false;
  const geo = geometry as { type: string; coordinates?: number[][][] };
  if (geo.type !== 'Polygon') return false;
  if (!Array.isArray(geo.coordinates)) return false;
  return true;
}

/**
 * Validate IANA timezone
 */
function isValidIANATimezone(timezone: string): boolean {
  if (!timezone || typeof timezone !== 'string') return false;
  if (!IANA_TIMEZONE_REGEX.test(timezone)) return false;
  
  try {
    // Try to use the timezone with Intl.DateTimeFormat
    Intl.DateTimeFormat(undefined, { timeZone: timezone });
    return true;
  } catch {
    return false;
  }
}

@Injectable()
export class OperationsService {
  constructor(
    @InjectRepository(Operation) private readonly opRepo: Repository<Operation>,
    @InjectRepository(Vehicle) private readonly vehicleRepo: Repository<Vehicle>,
  ) {}

  /**
   * Validate that `timezone` is a real IANA timezone string.
   * Delegates to `Intl.DateTimeFormat`, which is the canonical source of
   * truth for the Node.js / ICU timezone database and accepts every current
   * IANA zone without requiring a hardcoded allow-list.
   */
  isValidTimezone(timezone: string): boolean {
    return isValidIANATimezone(timezone);
  }

  async create(dto: CreateOperationDto, caller: JwtPayload): Promise<Operation> {
    if (!caller.tenantId) {
      throw new ForbiddenException('Tenant ID is required');
    }

    // Validate timezone
    if (!isValidIANATimezone(dto.timezone)) {
      throw new BadRequestException('Invalid timezone. Must be a valid IANA timezone (e.g., America/Sao_Paulo)');
    }

    // Validate centerPoint if provided
    if (dto.centerPoint && !isValidGeoJSONPoint(dto.centerPoint)) {
      throw new BadRequestException('Invalid centerPoint. Must be a valid GeoJSON Point');
    }

    // Validate area if provided
    if (dto.area && !isValidGeoJSONPolygon(dto.area)) {
      throw new BadRequestException('Invalid area. Must be a valid GeoJSON Polygon');
    }

    const op = this.opRepo.create();
    op.name = dto.name;
    op.type = dto.type;
    op.address = dto.address ?? null;
    op.timezone = dto.timezone;
    op.status = dto.status ?? OperationStatus.ACTIVE;
    op.settings = dto.settings ?? null;
    op.centerPoint = dto.centerPoint ?? null;
    op.area = dto.area ?? null;
    op.tenantId = caller.tenantId;
    op.contractId = dto.contractId ?? null;

    return this.opRepo.save(op);
  }

  async findAll(query?: ListOperationsDto): Promise<Operation[]> {
    const qb = this.opRepo.createQueryBuilder('op');

    // Only show non-deleted operations
    qb.andWhere('op.deleted_at IS NULL');

    if (query?.name) {
      qb.andWhere('op.name ILIKE :name', { name: `%${query.name}%` });
    }

    if (query?.contractId) {
      qb.andWhere('op.contract_id = :cid', { cid: query.contractId });
    }

    // Multi-tenant: non-super-admins only see their tenant
    if (!TenantContext.isSuperAdmin()) {
      const tenantId = TenantContext.getTenantId();
      if (tenantId != null) qb.andWhere('op.tenant_id = :tid', { tid: tenantId });
    }

    const page = query?.page ?? 1;
    const limit = query?.limit ?? 25;

    qb.skip((page - 1) * limit).take(limit);
    qb.orderBy('op.createdAt', 'DESC');

    return qb.getMany();
  }

  async findOne(id: number): Promise<Operation> {
    const op = await this.opRepo.findOne({ where: { id, deletedAt: IsNull() } });
    if (!op) throw new NotFoundException('Operation not found');

    // Soft delete check - don't return inactive operations
    if (op.status === OperationStatus.INACTIVE) {
      throw new NotFoundException('Operation not found');
    }

    // Ensure tenant allowed
    this.ensureTenantAllowed(op);

    return op;
  }

  private ensureTenantAllowed(op: Operation): void {
    if (TenantContext.isSuperAdmin()) return;
    const tenantId = TenantContext.getTenantId();
    if (tenantId == null || op.tenantId !== tenantId) {
      throw new ForbiddenException('Not allowed');
    }
  }

  async update(id: number, dto: UpdateOperationDto): Promise<Operation> {
    const op = await this.opRepo.findOne({ where: { id } });
    if (!op) throw new NotFoundException('Operation not found');
    
    // Soft delete check
    if (op.status === OperationStatus.INACTIVE) {
      throw new NotFoundException('Operation not found');
    }
    
    this.ensureTenantAllowed(op);

    // Validate timezone if provided
    if (dto.timezone && !isValidIANATimezone(dto.timezone)) {
      throw new BadRequestException('Invalid timezone. Must be a valid IANA timezone (e.g., America/Sao_Paulo)');
    }

    // Validate centerPoint if provided
    if (dto.centerPoint && !isValidGeoJSONPoint(dto.centerPoint)) {
      throw new BadRequestException('Invalid centerPoint. Must be a valid GeoJSON Point');
    }

    // Validate area if provided
    if (dto.area && !isValidGeoJSONPolygon(dto.area)) {
      throw new BadRequestException('Invalid area. Must be a valid GeoJSON Polygon');
    }

    Object.assign(op, dto);
    return this.opRepo.save(op);
  }

  /**
   * Soft delete an operation
   * - Sets status to INACTIVE instead of removing from database
   * - Checks if there are active vehicles associated
   */
  async remove(id: number): Promise<boolean> {
    const op = await this.opRepo.findOne({ where: { id, deletedAt: IsNull() } });
    if (!op) throw new NotFoundException('Operation not found');
    
    // Already deleted
    if (op.status === OperationStatus.INACTIVE) {
      throw new NotFoundException('Operation not found');
    }
    
    this.ensureTenantAllowed(op);

    // Check for active vehicles
    const vehicleCount = await this.vehicleRepo.count({
      where: { operationId: id, status: 'active' as any },
    });

    if (vehicleCount > 0) {
      throw new BadRequestException(
        `Cannot delete operation with ${vehicleCount} active vehicle(s). Please reassign or remove vehicles first.`
      );
    }

    // Soft delete: update status to INACTIVE
    op.status = OperationStatus.INACTIVE;
    await this.opRepo.save(op);
    
    return true;
  }

  /**
   * Get vehicles for an operation
   */
  async findVehiclesByOperation(operationId: number): Promise<Vehicle[]> {
    const op = await this.opRepo.findOne({ where: { id: operationId } });
    if (!op || op.status === OperationStatus.INACTIVE) {
      throw new NotFoundException('Operation not found');
    }
    
    this.ensureTenantAllowed(op);

    return this.vehicleRepo.find({
      where: { operationId },
      order: { createdAt: 'DESC' },
    });
  }

  /**
   * Check if operation exists and belongs to tenant
   */
  async existsAndBelongsToTenant(id: number, tenantId: number | null): Promise<boolean> {
    if (tenantId == null) return false;
    
    const op = await this.opRepo.findOne({ 
      where: { id, tenantId, status: OperationStatus.ACTIVE } 
    });
    
    return !!op;
  }

  /**
   * Soft delete an operation by setting deleted_at timestamp
   */
  async softDelete(id: number): Promise<void> {
    const op = await this.opRepo.findOne({ where: { id, deletedAt: IsNull() } });
    if (!op) throw new NotFoundException('Operation not found');
    this.ensureTenantAllowed(op);

    op.deletedAt = new Date();
    await this.opRepo.save(op);
  }
}