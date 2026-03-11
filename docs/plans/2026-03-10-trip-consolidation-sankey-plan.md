# Trip Consolidation & Sankey Chart — Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Consolidate truck trips from telemetry cycle data and visualize origin-destination flows in a Sankey chart.

**Architecture:** Hybrid — SQL on-the-fly for trip listing via PostgreSQL window functions, cached aggregation table for Sankey. Auto-registration of geofences in ingestor. New NestJS modules for operation geofences and trips. New dashboard page with Sankey (d3-sankey + SVG) and trip table.

**Tech Stack:** PostgreSQL, NestJS/TypeORM, Next.js/React, d3-sankey, Recharts (existing), Tailwind CSS.

---

## Task 1: Database Migration — `operation_geofences` table

**Files:**
- Create: `platform/src/migrations/1773500000000-CreateOperationGeofencesTable.ts`

**Step 1: Write the migration**

```typescript
import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateOperationGeofencesTable1773500000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TYPE operationgeofencestatus AS ENUM ('pending', 'active', 'inactive')
    `);

    await queryRunner.query(`
      CREATE TABLE operation_geofences (
        id SERIAL PRIMARY KEY,
        operation_id INTEGER NOT NULL REFERENCES operations(id) ON DELETE CASCADE,
        device_geofence_id INTEGER NOT NULL,
        name VARCHAR(200),
        type VARCHAR(100),
        status operationgeofencestatus NOT NULL DEFAULT 'pending',
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        UNIQUE(operation_id, device_geofence_id)
      )
    `);

    await queryRunner.query(`
      CREATE INDEX ix_operation_geofences_operation ON operation_geofences(operation_id)
    `);

    await queryRunner.query(`
      CREATE INDEX ix_operation_geofences_status ON operation_geofences(status)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS operation_geofences`);
    await queryRunner.query(`DROP TYPE IF EXISTS operationgeofencestatus`);
  }
}
```

**Step 2: Run the migration**

Run: `cd platform && npm run build && npm run typeorm migration:run`
Expected: Migration executes successfully, table created.

**Step 3: Commit**

```bash
git add platform/src/migrations/1773500000000-CreateOperationGeofencesTable.ts
git commit -m "feat(platform): add operation_geofences table migration"
```

---

## Task 2: Database Migration — `trip_aggregations` table

**Files:**
- Create: `platform/src/migrations/1773500000001-CreateTripAggregationsTable.ts`

**Step 1: Write the migration**

```typescript
import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateTripAggregationsTable1773500000001 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE trip_aggregations (
        id SERIAL PRIMARY KEY,
        operation_id INTEGER NOT NULL,
        origin_geofence_id INTEGER NOT NULL,
        destination_geofence_id INTEGER NOT NULL,
        trip_count INTEGER NOT NULL DEFAULT 0,
        avg_travel_time_secs INTEGER,
        period_start TIMESTAMPTZ NOT NULL,
        period_end TIMESTAMPTZ NOT NULL,
        computed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        UNIQUE(operation_id, origin_geofence_id, destination_geofence_id, period_start, period_end)
      )
    `);

    await queryRunner.query(`
      CREATE INDEX ix_trip_aggregations_operation_period
      ON trip_aggregations(operation_id, period_start, period_end)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS trip_aggregations`);
  }
}
```

**Step 2: Run the migration**

Run: `cd platform && npm run build && npm run typeorm migration:run`
Expected: Migration executes successfully.

**Step 3: Commit**

```bash
git add platform/src/migrations/1773500000001-CreateTripAggregationsTable.ts
git commit -m "feat(platform): add trip_aggregations table migration"
```

---

## Task 3: TypeORM Entities — OperationGeofence and TripAggregation

**Files:**
- Create: `platform/src/entities/operation-geofence.entity.ts`
- Create: `platform/src/entities/trip-aggregation.entity.ts`
- Modify: `platform/src/app.module.ts:63-80` (add entities to TypeORM config)

**Step 1: Create OperationGeofence entity**

Follow the pattern in `platform/src/entities/device.entity.ts`:

```typescript
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
  Unique,
} from 'typeorm';
import { Operation } from './operation.entity';

export enum OperationGeofenceStatus {
  PENDING = 'pending',
  ACTIVE = 'active',
  INACTIVE = 'inactive',
}

@Entity({ name: 'operation_geofences' })
@Unique(['operationId', 'deviceGeofenceId'])
export class OperationGeofence {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ name: 'operation_id', type: 'int' })
  operationId!: number;

  @Column({ name: 'device_geofence_id', type: 'int' })
  deviceGeofenceId!: number;

  @Column({ type: 'varchar', length: 200, nullable: true })
  name!: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  type!: string | null;

  @Column({
    type: 'enum',
    enum: OperationGeofenceStatus,
    default: OperationGeofenceStatus.PENDING,
  })
  status!: OperationGeofenceStatus;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;

  @ManyToOne(() => Operation, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'operation_id' })
  operation!: Operation;
}
```

**Step 2: Create TripAggregation entity**

```typescript
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  Unique,
} from 'typeorm';

@Entity({ name: 'trip_aggregations' })
@Unique(['operationId', 'originGeofenceId', 'destinationGeofenceId', 'periodStart', 'periodEnd'])
export class TripAggregation {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ name: 'operation_id', type: 'int' })
  operationId!: number;

  @Column({ name: 'origin_geofence_id', type: 'int' })
  originGeofenceId!: number;

  @Column({ name: 'destination_geofence_id', type: 'int' })
  destinationGeofenceId!: number;

  @Column({ name: 'trip_count', type: 'int', default: 0 })
  tripCount!: number;

  @Column({ name: 'avg_travel_time_secs', type: 'int', nullable: true })
  avgTravelTimeSecs!: number | null;

  @Column({ name: 'period_start', type: 'timestamptz' })
  periodStart!: Date;

  @Column({ name: 'period_end', type: 'timestamptz' })
  periodEnd!: Date;

  @Column({ name: 'computed_at', type: 'timestamptz' })
  computedAt!: Date;
}
```

**Step 3: Register entities in app.module.ts**

Modify `platform/src/app.module.ts`. Add imports at the top:

```typescript
import { OperationGeofence } from './entities/operation-geofence.entity';
import { TripAggregation } from './entities/trip-aggregation.entity';
```

Add to the `entities` array (after `Geofence`):

```typescript
OperationGeofence,
TripAggregation,
```

**Step 4: Verify the build compiles**

Run: `cd platform && npm run build`
Expected: Build succeeds with no errors.

**Step 5: Commit**

```bash
git add platform/src/entities/operation-geofence.entity.ts \
       platform/src/entities/trip-aggregation.entity.ts \
       platform/src/app.module.ts
git commit -m "feat(platform): add OperationGeofence and TripAggregation entities"
```

---

## Task 4: RBAC Permissions for Operation Geofences

**Files:**
- Modify: `platform/src/common/rbac/permissions.ts:13-67` (add new permissions)
- Modify: `platform/src/common/rbac/permissions.ts:69-158` (add to role maps)

**Step 1: Add new permissions to the enum**

After the existing `GEOFENCE_DELETE` line (~line 63), add:

```typescript
  // Operation Geofence management
  OPERATION_GEOFENCE_READ = 'operation_geofence:read',
  OPERATION_GEOFENCE_UPDATE = 'operation_geofence:update',

  // Trip analytics
  TRIP_READ = 'trip:read',
```

**Step 2: Add permissions to role maps**

Add to `OWNER` array (after `Permission.GEOFENCE_DELETE`):
```typescript
    Permission.OPERATION_GEOFENCE_READ,
    Permission.OPERATION_GEOFENCE_UPDATE,
    Permission.TRIP_READ,
```

Add to `ADMIN` array (after `Permission.GEOFENCE_DELETE`):
```typescript
    Permission.OPERATION_GEOFENCE_READ,
    Permission.OPERATION_GEOFENCE_UPDATE,
    Permission.TRIP_READ,
```

Add to `OPERATOR` array (after `Permission.GEOFENCE_READ`):
```typescript
    Permission.OPERATION_GEOFENCE_READ,
    Permission.TRIP_READ,
```

Add to `VIEWER` array (after `Permission.GEOFENCE_READ`):
```typescript
    Permission.OPERATION_GEOFENCE_READ,
    Permission.TRIP_READ,
```

**Step 3: Verify build**

Run: `cd platform && npm run build`
Expected: No errors.

**Step 4: Commit**

```bash
git add platform/src/common/rbac/permissions.ts
git commit -m "feat(platform): add RBAC permissions for operation geofences and trips"
```

---

## Task 5: OperationGeofences Module — Service, Resolver, Types

**Files:**
- Create: `platform/src/operation-geofences/operation-geofences.module.ts`
- Create: `platform/src/operation-geofences/operation-geofences.service.ts`
- Create: `platform/src/operation-geofences/operation-geofences.resolver.ts`
- Create: `platform/src/operation-geofences/types/operation-geofence.types.ts`
- Create: `platform/src/operation-geofences/types/operation-geofence.inputs.ts`
- Modify: `platform/src/app.module.ts` (import module)

**Step 1: Create GraphQL types**

File: `platform/src/operation-geofences/types/operation-geofence.types.ts`

```typescript
import { ObjectType, Field, ID, Int, registerEnumType } from '@nestjs/graphql';
import { OperationGeofenceStatus } from '../../entities/operation-geofence.entity';

registerEnumType(OperationGeofenceStatus, {
  name: 'OperationGeofenceStatus',
  description: 'Status of an operation geofence registration',
});

@ObjectType()
export class OperationGeofenceType {
  @Field(() => ID)
  id!: number;

  @Field(() => ID)
  operationId!: number;

  @Field(() => Int)
  deviceGeofenceId!: number;

  @Field(() => String, { nullable: true })
  name!: string | null;

  @Field(() => String, { nullable: true })
  type!: string | null;

  @Field(() => OperationGeofenceStatus)
  status!: OperationGeofenceStatus;

  @Field()
  createdAt!: Date;

  @Field()
  updatedAt!: Date;
}
```

**Step 2: Create GraphQL inputs**

File: `platform/src/operation-geofences/types/operation-geofence.inputs.ts`

```typescript
import { InputType, Field } from '@nestjs/graphql';
import { IsOptional, IsNotEmpty } from 'class-validator';
import { OperationGeofenceStatus } from '../../entities/operation-geofence.entity';

@InputType()
export class UpdateOperationGeofenceInput {
  @Field(() => String, { nullable: true })
  @IsOptional()
  name?: string;

  @Field(() => String, { nullable: true })
  @IsOptional()
  type?: string;

  @Field(() => OperationGeofenceStatus, { nullable: true })
  @IsOptional()
  status?: OperationGeofenceStatus;
}
```

**Step 3: Create the service**

File: `platform/src/operation-geofences/operation-geofences.service.ts`

Follow the pattern in `platform/src/geofences/geofences.service.ts`:

```typescript
import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { OperationGeofence, OperationGeofenceStatus } from '../entities/operation-geofence.entity';
import { Operation } from '../entities/operation.entity';
import { TenantContext } from '../common/tenant/tenant.context';

@Injectable()
export class OperationGeofencesService {
  constructor(
    @InjectRepository(OperationGeofence)
    private readonly repo: Repository<OperationGeofence>,
    @InjectRepository(Operation)
    private readonly opRepo: Repository<Operation>,
  ) {}

  /**
   * List all operation geofences for a given operation.
   */
  async findByOperation(operationId: number): Promise<OperationGeofence[]> {
    await this.validateOperationAccess(operationId);
    return this.repo.find({
      where: { operationId },
      order: { deviceGeofenceId: 'ASC' },
    });
  }

  /**
   * Return distinct type values used in this operation (for autocomplete).
   */
  async getTypes(operationId: number): Promise<string[]> {
    await this.validateOperationAccess(operationId);

    const results = await this.repo
      .createQueryBuilder('og')
      .select('DISTINCT og.type', 'type')
      .where('og.operation_id = :operationId', { operationId })
      .andWhere('og.type IS NOT NULL')
      .orderBy('og.type', 'ASC')
      .getRawMany();

    return results.map((r) => r.type as string);
  }

  /**
   * Update an operation geofence (name, type, status).
   * Setting name + type automatically promotes status from pending to active.
   */
  async update(
    id: number,
    data: { name?: string; type?: string; status?: OperationGeofenceStatus },
  ): Promise<OperationGeofence> {
    const geofence = await this.repo.findOne({
      where: { id },
      relations: ['operation'],
    });

    if (!geofence) {
      throw new NotFoundException('Operation geofence not found');
    }

    await this.validateOperationAccess(geofence.operationId);

    if (data.name !== undefined) geofence.name = data.name;
    if (data.type !== undefined) geofence.type = data.type;

    // Auto-promote to active when name and type are both set
    if (data.status !== undefined) {
      geofence.status = data.status;
    } else if (
      geofence.status === OperationGeofenceStatus.PENDING &&
      geofence.name &&
      geofence.type
    ) {
      geofence.status = OperationGeofenceStatus.ACTIVE;
    }

    return this.repo.save(geofence);
  }

  /**
   * Validate that the caller has access to the operation.
   */
  private async validateOperationAccess(operationId: number): Promise<void> {
    const operation = await this.opRepo.findOne({ where: { id: operationId } });
    if (!operation) {
      throw new NotFoundException('Operation not found');
    }

    if (!TenantContext.isSuperAdmin()) {
      const tenantId = TenantContext.getTenantId();
      if (tenantId == null || operation.tenantId !== tenantId) {
        throw new ForbiddenException('Not allowed');
      }
    }
  }
}
```

**Step 4: Create the resolver**

File: `platform/src/operation-geofences/operation-geofences.resolver.ts`

Follow the pattern in `platform/src/geofences/geofences.resolver.ts`:

```typescript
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
```

**Step 5: Create the module**

File: `platform/src/operation-geofences/operation-geofences.module.ts`

```typescript
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { OperationGeofence } from '../entities/operation-geofence.entity';
import { Operation } from '../entities/operation.entity';
import { OperationGeofencesService } from './operation-geofences.service';
import { OperationGeofencesResolver } from './operation-geofences.resolver';

@Module({
  imports: [TypeOrmModule.forFeature([OperationGeofence, Operation])],
  providers: [OperationGeofencesService, OperationGeofencesResolver],
  exports: [OperationGeofencesService],
})
export class OperationGeofencesModule {}
```

**Step 6: Register module in app.module.ts**

Add import at top of `platform/src/app.module.ts`:
```typescript
import { OperationGeofencesModule } from './operation-geofences/operation-geofences.module';
```

Add to `imports` array (after `GeofencesModule`):
```typescript
    OperationGeofencesModule,
```

**Step 7: Verify build**

Run: `cd platform && npm run build`
Expected: Build succeeds, GraphQL schema regenerated with new types.

**Step 8: Commit**

```bash
git add platform/src/operation-geofences/ platform/src/app.module.ts
git commit -m "feat(platform): add OperationGeofences module with service, resolver, and types"
```

---

## Task 6: Trips Module — Service with SQL Trip Reconstruction

**Files:**
- Create: `platform/src/trips/trips.module.ts`
- Create: `platform/src/trips/trips.service.ts`
- Create: `platform/src/trips/types/trip.types.ts`
- Create: `platform/src/trips/types/trip.inputs.ts`
- Modify: `platform/src/app.module.ts` (import module)

**Step 1: Create GraphQL types**

File: `platform/src/trips/types/trip.types.ts`

```typescript
import { ObjectType, Field, ID, Int, registerEnumType } from '@nestjs/graphql';

export enum TripStatus {
  COMPLETE = 'complete',
  IN_PROGRESS = 'in_progress',
}

registerEnumType(TripStatus, {
  name: 'TripStatus',
});

@ObjectType()
export class Trip {
  @Field(() => String)
  id!: string;

  @Field(() => ID)
  vehicleId!: number;

  @Field(() => String)
  vehiclePlate!: string;

  @Field(() => Int)
  originGeofenceId!: number;

  @Field(() => String, { nullable: true })
  originName!: string | null;

  @Field(() => String, { nullable: true })
  originType!: string | null;

  @Field(() => Int)
  destinationGeofenceId!: number;

  @Field(() => String, { nullable: true })
  destinationName!: string | null;

  @Field(() => String, { nullable: true })
  destinationType!: string | null;

  @Field()
  loadStartAt!: Date;

  @Field({ nullable: true })
  loadEndAt?: Date;

  @Field({ nullable: true })
  unloadStartAt?: Date;

  @Field({ nullable: true })
  unloadEndAt?: Date;

  @Field(() => Int, { nullable: true })
  queueTimeSecs?: number;

  @Field(() => Int, { nullable: true })
  loadingTimeSecs?: number;

  @Field(() => Int, { nullable: true })
  travelTimeSecs?: number;

  @Field(() => Int, { nullable: true })
  totalCycleTimeSecs?: number;

  @Field(() => TripStatus)
  status!: TripStatus;
}

@ObjectType()
export class TripConnection {
  @Field(() => [Trip])
  items!: Trip[];

  @Field(() => Int)
  total!: number;

  @Field(() => Int)
  unclassifiedCount!: number;
}

@ObjectType()
export class SankeyFlow {
  @Field(() => Int)
  originGeofenceId!: number;

  @Field(() => String)
  originName!: string;

  @Field(() => Int)
  destinationGeofenceId!: number;

  @Field(() => String)
  destinationName!: string;

  @Field(() => Int)
  tripCount!: number;

  @Field(() => Int)
  avgTravelTimeSecs!: number;
}

@ObjectType()
export class SankeyData {
  @Field(() => [SankeyFlow])
  flows!: SankeyFlow[];

  @Field()
  computedAt!: Date;

  @Field(() => Int)
  unclassifiedCount!: number;
}
```

**Step 2: Create GraphQL inputs**

File: `platform/src/trips/types/trip.inputs.ts`

```typescript
import { InputType, Field, ID, Int } from '@nestjs/graphql';
import { IsNotEmpty, IsOptional } from 'class-validator';

@InputType()
export class TripsFilterInput {
  @Field(() => ID)
  @IsNotEmpty()
  operationId!: number;

  @Field()
  @IsNotEmpty()
  startDate!: Date;

  @Field()
  @IsNotEmpty()
  endDate!: Date;

  @Field(() => ID, { nullable: true })
  @IsOptional()
  vehicleId?: number;

  @Field(() => Int, { nullable: true, defaultValue: 50 })
  @IsOptional()
  limit?: number;

  @Field(() => Int, { nullable: true, defaultValue: 0 })
  @IsOptional()
  offset?: number;
}
```

**Step 3: Create the trips service**

File: `platform/src/trips/trips.service.ts`

This is the core logic. Follow the pattern in `platform/src/dashboard/dashboard.service.ts` for raw SQL + Redis cache:

```typescript
import { Injectable, Logger, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';
import Redis from 'ioredis';
import { TripStatus } from './types/trip.types';

interface TripRow {
  vehicle_id: number;
  vehicle_plate: string;
  origin_geofence_id: number;
  origin_name: string | null;
  origin_type: string | null;
  origin_status: string | null;
  destination_geofence_id: number;
  destination_name: string | null;
  destination_type: string | null;
  destination_status: string | null;
  load_start_at: Date;
  load_end_at: Date | null;
  unload_start_at: Date | null;
  unload_end_at: Date | null;
  queue_time_secs: number | null;
  loading_time_secs: number | null;
}

interface SankeyRow {
  origin_geofence_id: number;
  origin_name: string;
  destination_geofence_id: number;
  destination_name: string;
  trip_count: number;
  avg_travel_time_secs: number;
}

@Injectable()
export class TripsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(TripsService.name);
  private redis!: Redis;
  private readonly SANKEY_CACHE_TTL = 300; // 5 minutes
  private readonly SANKEY_CACHE_PREFIX = 'sankey';

  constructor(
    private readonly dataSource: DataSource,
    private readonly configService: ConfigService,
  ) {}

  async onModuleInit() {
    const host = this.configService.get<string>('REDIS_HOST', 'localhost');
    const port = this.configService.get<number>('REDIS_PORT', 6379);
    const password = this.configService.get<string>('REDIS_PASSWORD');
    this.redis = new Redis({ host, port, password });
    this.redis.on('error', (err) => {
      this.logger.error('Redis connection error:', err);
    });
  }

  async onModuleDestroy() {
    if (this.redis) await this.redis.quit();
  }

  /**
   * Reconstruct trips on-the-fly from telemetry using window functions.
   *
   * Logic:
   * 1. Get all geofence transitions (geofence_id changes) for vehicles in the operation
   * 2. Pair consecutive non-zero geofence entries as origin → destination
   * 3. Join with operation_geofences for names and types
   * 4. Filter out entries where geofence_id = 0 (transit)
   */
  async getTrips(filter: {
    operationId: number;
    startDate: Date;
    endDate: Date;
    vehicleId?: number;
    limit: number;
    offset: number;
  }) {
    const vehicleFilter = filter.vehicleId
      ? 'AND v.id = $4'
      : '';
    const params: unknown[] = [
      filter.operationId,
      filter.startDate,
      filter.endDate,
    ];
    if (filter.vehicleId) params.push(filter.vehicleId);

    // CTE: detect geofence transitions per vehicle
    const sql = `
      WITH transitions AS (
        SELECT
          v.id AS vehicle_id,
          v.plate AS vehicle_plate,
          t.geofence_id,
          t.recorded_at,
          t.cycle_start_at,
          t.cycle_end_at,
          t.queue_time_secs,
          t.loading_time_secs,
          LAG(t.geofence_id) OVER w AS prev_geofence_id,
          ROW_NUMBER() OVER w AS rn
        FROM telemetry t
        JOIN devices d ON d.id = t.device_id
        JOIN vehicles v ON v.current_device_id = d.id
        WHERE v.operation_id = $1
          AND t.recorded_at BETWEEN $2 AND $3
          AND t.geofence_id IS NOT NULL
          ${vehicleFilter}
        WINDOW w AS (PARTITION BY v.id ORDER BY t.recorded_at)
      ),
      geofence_entries AS (
        SELECT *
        FROM transitions
        WHERE geofence_id > 0
          AND (prev_geofence_id IS NULL OR geofence_id != prev_geofence_id)
      ),
      paired AS (
        SELECT
          ge.vehicle_id,
          ge.vehicle_plate,
          ge.geofence_id AS origin_geofence_id,
          ge.recorded_at AS load_start_at,
          ge.cycle_end_at AS load_end_at,
          ge.queue_time_secs,
          ge.loading_time_secs,
          LEAD(ge.geofence_id) OVER w AS destination_geofence_id,
          LEAD(ge.recorded_at) OVER w AS unload_start_at,
          LEAD(ge.cycle_end_at) OVER w AS unload_end_at
        FROM geofence_entries ge
        WINDOW w AS (PARTITION BY ge.vehicle_id ORDER BY ge.recorded_at)
      )
      SELECT
        p.vehicle_id,
        p.vehicle_plate,
        p.origin_geofence_id,
        og_origin.name AS origin_name,
        og_origin.type AS origin_type,
        og_origin.status AS origin_status,
        p.destination_geofence_id,
        og_dest.name AS destination_name,
        og_dest.type AS destination_type,
        og_dest.status AS destination_status,
        p.load_start_at,
        p.load_end_at,
        p.unload_start_at,
        p.unload_end_at,
        p.queue_time_secs,
        p.loading_time_secs
      FROM paired p
      LEFT JOIN operation_geofences og_origin
        ON og_origin.operation_id = $1
        AND og_origin.device_geofence_id = p.origin_geofence_id
      LEFT JOIN operation_geofences og_dest
        ON og_dest.operation_id = $1
        AND og_dest.device_geofence_id = p.destination_geofence_id
      WHERE p.destination_geofence_id IS NOT NULL
        AND p.origin_geofence_id != p.destination_geofence_id
      ORDER BY p.load_start_at DESC
    `;

    const rows: TripRow[] = await this.dataSource.query(sql, params);

    // Separate classified vs unclassified
    const classified = rows.filter(
      (r) => r.origin_status === 'active' && r.destination_status === 'active',
    );
    const unclassifiedCount = rows.length - classified.length;

    // Paginate classified trips
    const total = classified.length;
    const paginated = classified.slice(filter.offset, filter.offset + filter.limit);

    const items = paginated.map((r) => {
      const travelTimeSecs =
        r.load_end_at && r.unload_start_at
          ? Math.round(
              (new Date(r.unload_start_at).getTime() -
                new Date(r.load_end_at).getTime()) /
                1000,
            )
          : null;

      const totalCycleTimeSecs =
        r.unload_end_at
          ? Math.round(
              (new Date(r.unload_end_at).getTime() -
                new Date(r.load_start_at).getTime()) /
                1000,
            )
          : null;

      return {
        id: `${r.vehicle_id}-${new Date(r.load_start_at).getTime()}`,
        vehicleId: r.vehicle_id,
        vehiclePlate: r.vehicle_plate,
        originGeofenceId: r.origin_geofence_id,
        originName: r.origin_name,
        originType: r.origin_type,
        destinationGeofenceId: r.destination_geofence_id,
        destinationName: r.destination_name,
        destinationType: r.destination_type,
        loadStartAt: r.load_start_at,
        loadEndAt: r.load_end_at ?? undefined,
        unloadStartAt: r.unload_start_at ?? undefined,
        unloadEndAt: r.unload_end_at ?? undefined,
        queueTimeSecs: r.queue_time_secs ?? undefined,
        loadingTimeSecs: r.loading_time_secs ?? undefined,
        travelTimeSecs: travelTimeSecs ?? undefined,
        totalCycleTimeSecs: totalCycleTimeSecs ?? undefined,
        status: r.unload_end_at ? TripStatus.COMPLETE : TripStatus.IN_PROGRESS,
      };
    });

    return { items, total, unclassifiedCount };
  }

  /**
   * Get Sankey aggregation data. Uses Redis cache with 5-min TTL.
   * On cache miss, computes from trip_aggregations table or recalculates.
   */
  async getSankeyData(filter: {
    operationId: number;
    startDate: Date;
    endDate: Date;
    vehicleId?: number;
  }) {
    const cacheKey = `${this.SANKEY_CACHE_PREFIX}:${filter.operationId}:${filter.startDate.toISOString()}:${filter.endDate.toISOString()}:${filter.vehicleId ?? 'all'}`;

    // Try cache
    try {
      const cached = await this.redis.get(cacheKey);
      if (cached) return JSON.parse(cached);
    } catch {
      this.logger.warn('Redis cache read error for sankey');
    }

    // Compute aggregation
    const result = await this.computeSankeyAggregation(filter);

    // Write to cache
    try {
      await this.redis.setex(cacheKey, this.SANKEY_CACHE_TTL, JSON.stringify(result));
    } catch {
      this.logger.warn('Redis cache write error for sankey');
    }

    return result;
  }

  private async computeSankeyAggregation(filter: {
    operationId: number;
    startDate: Date;
    endDate: Date;
    vehicleId?: number;
  }) {
    const vehicleFilter = filter.vehicleId ? 'AND v.id = $4' : '';
    const params: unknown[] = [filter.operationId, filter.startDate, filter.endDate];
    if (filter.vehicleId) params.push(filter.vehicleId);

    const sql = `
      WITH transitions AS (
        SELECT
          v.id AS vehicle_id,
          t.geofence_id,
          t.recorded_at,
          t.cycle_end_at,
          LAG(t.geofence_id) OVER w AS prev_geofence_id
        FROM telemetry t
        JOIN devices d ON d.id = t.device_id
        JOIN vehicles v ON v.current_device_id = d.id
        WHERE v.operation_id = $1
          AND t.recorded_at BETWEEN $2 AND $3
          AND t.geofence_id IS NOT NULL
          ${vehicleFilter}
        WINDOW w AS (PARTITION BY v.id ORDER BY t.recorded_at)
      ),
      geofence_entries AS (
        SELECT *
        FROM transitions
        WHERE geofence_id > 0
          AND (prev_geofence_id IS NULL OR geofence_id != prev_geofence_id)
      ),
      paired AS (
        SELECT
          ge.geofence_id AS origin_id,
          ge.cycle_end_at AS origin_end,
          LEAD(ge.geofence_id) OVER w AS dest_id,
          LEAD(ge.recorded_at) OVER w AS dest_start
        FROM geofence_entries ge
        WINDOW w AS (PARTITION BY ge.vehicle_id ORDER BY ge.recorded_at)
      )
      SELECT
        p.origin_id AS origin_geofence_id,
        COALESCE(og_o.name, 'Geofence #' || p.origin_id) AS origin_name,
        p.dest_id AS destination_geofence_id,
        COALESCE(og_d.name, 'Geofence #' || p.dest_id) AS destination_name,
        COUNT(*)::int AS trip_count,
        COALESCE(AVG(
          CASE WHEN p.origin_end IS NOT NULL AND p.dest_start IS NOT NULL
          THEN EXTRACT(EPOCH FROM (p.dest_start - p.origin_end))::int
          END
        ), 0)::int AS avg_travel_time_secs
      FROM paired p
      JOIN operation_geofences og_o
        ON og_o.operation_id = $1
        AND og_o.device_geofence_id = p.origin_id
        AND og_o.status = 'active'
      JOIN operation_geofences og_d
        ON og_d.operation_id = $1
        AND og_d.device_geofence_id = p.dest_id
        AND og_d.status = 'active'
      WHERE p.dest_id IS NOT NULL
        AND p.origin_id != p.dest_id
      GROUP BY p.origin_id, og_o.name, p.dest_id, og_d.name
      ORDER BY trip_count DESC
    `;

    const flows: SankeyRow[] = await this.dataSource.query(sql, params);

    // Count unclassified (trips with non-active geofences)
    const unclassifiedSql = `
      WITH transitions AS (
        SELECT
          v.id AS vehicle_id,
          t.geofence_id,
          t.recorded_at,
          LAG(t.geofence_id) OVER w AS prev_geofence_id
        FROM telemetry t
        JOIN devices d ON d.id = t.device_id
        JOIN vehicles v ON v.current_device_id = d.id
        WHERE v.operation_id = $1
          AND t.recorded_at BETWEEN $2 AND $3
          AND t.geofence_id IS NOT NULL
          ${vehicleFilter}
        WINDOW w AS (PARTITION BY v.id ORDER BY t.recorded_at)
      ),
      geofence_entries AS (
        SELECT * FROM transitions
        WHERE geofence_id > 0
          AND (prev_geofence_id IS NULL OR geofence_id != prev_geofence_id)
      ),
      paired AS (
        SELECT
          ge.geofence_id AS origin_id,
          LEAD(ge.geofence_id) OVER (PARTITION BY ge.vehicle_id ORDER BY ge.recorded_at) AS dest_id
        FROM geofence_entries ge
      )
      SELECT COUNT(*)::int AS cnt
      FROM paired p
      LEFT JOIN operation_geofences og_o
        ON og_o.operation_id = $1 AND og_o.device_geofence_id = p.origin_id AND og_o.status = 'active'
      LEFT JOIN operation_geofences og_d
        ON og_d.operation_id = $1 AND og_d.device_geofence_id = p.dest_id AND og_d.status = 'active'
      WHERE p.dest_id IS NOT NULL
        AND p.origin_id != p.dest_id
        AND (og_o.id IS NULL OR og_d.id IS NULL)
    `;

    const [{ cnt }] = await this.dataSource.query(unclassifiedSql, params);

    // Persist to trip_aggregations for future use
    await this.persistAggregation(filter, flows);

    return {
      flows: flows.map((f) => ({
        originGeofenceId: f.origin_geofence_id,
        originName: f.origin_name,
        destinationGeofenceId: f.destination_geofence_id,
        destinationName: f.destination_name,
        tripCount: f.trip_count,
        avgTravelTimeSecs: f.avg_travel_time_secs,
      })),
      computedAt: new Date(),
      unclassifiedCount: cnt,
    };
  }

  private async persistAggregation(
    filter: { operationId: number; startDate: Date; endDate: Date },
    flows: SankeyRow[],
  ) {
    try {
      // Delete old aggregation for this period
      await this.dataSource.query(
        `DELETE FROM trip_aggregations
         WHERE operation_id = $1 AND period_start = $2 AND period_end = $3`,
        [filter.operationId, filter.startDate, filter.endDate],
      );

      if (flows.length > 0) {
        const values = flows
          .map(
            (f, i) =>
              `($1, $${i * 4 + 4}, $${i * 4 + 5}, $${i * 4 + 6}, $${i * 4 + 7}, $2, $3, now())`,
          )
          .join(', ');

        const flowParams: unknown[] = [
          filter.operationId,
          filter.startDate,
          filter.endDate,
        ];
        for (const f of flows) {
          flowParams.push(
            f.origin_geofence_id,
            f.destination_geofence_id,
            f.trip_count,
            f.avg_travel_time_secs,
          );
        }

        await this.dataSource.query(
          `INSERT INTO trip_aggregations
           (operation_id, origin_geofence_id, destination_geofence_id, trip_count, avg_travel_time_secs, period_start, period_end, computed_at)
           VALUES ${values}`,
          flowParams,
        );
      }
    } catch (err) {
      this.logger.warn('Failed to persist trip aggregation:', err);
    }
  }
}
```

**Step 4: Create trips resolver**

File: `platform/src/trips/trips.resolver.ts`

```typescript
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
```

**Step 5: Create trips module**

File: `platform/src/trips/trips.module.ts`

```typescript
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
```

**Step 6: Register in app.module.ts**

Add import:
```typescript
import { TripsModule } from './trips/trips.module';
```

Add to imports array (after `OperationGeofencesModule`):
```typescript
    TripsModule,
```

**Step 7: Verify build**

Run: `cd platform && npm run build`
Expected: Build succeeds.

**Step 8: Commit**

```bash
git add platform/src/trips/ platform/src/app.module.ts
git commit -m "feat(platform): add Trips module with SQL trip reconstruction and Sankey aggregation"
```

---

## Task 7: Ingestor — Auto-register Geofences

**Files:**
- Modify: `ingestor/src/database/writer.py:18-29` (add cache)
- Modify: `ingestor/src/database/writer.py:42-153` (modify flush)
- Modify: `ingestor/src/database/models.py` (add OperationGeofence model)

**Step 1: Add OperationGeofence SQLAlchemy model**

Add to `ingestor/src/database/models.py`, after the `Telemetry` class:

```python
class OperationGeofenceStatus(str, enum.Enum):
    pending = "pending"
    active = "active"
    inactive = "inactive"


class OperationGeofence(TimestampMixin, Base):
    __tablename__ = "operation_geofences"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    operation_id: Mapped[int] = mapped_column(Integer, ForeignKey("operations.id"), nullable=False)
    device_geofence_id: Mapped[int] = mapped_column(Integer, nullable=False)
    name: Mapped[Optional[str]] = mapped_column(String(200), nullable=True)
    type: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    status: Mapped[OperationGeofenceStatus] = mapped_column(
        Enum(OperationGeofenceStatus, name="operationgeofencestatus", create_type=False),
        nullable=False,
        default=OperationGeofenceStatus.pending,
    )

    __table_args__ = (
        UniqueConstraint("operation_id", "device_geofence_id", name="uq_op_geofence"),
    )
```

Don't forget to add imports at the top of models.py:
```python
from sqlalchemy import UniqueConstraint
```

**Step 2: Add cache and auto-registration to DatabaseWriter**

Modify `ingestor/src/database/writer.py`:

Add to `__init__` (after `self._device_tenant_cache`):
```python
        self._device_operation_cache: dict[str, int | None] = {}  # imei -> operation_id
        self._geofence_registry_cache: set[tuple[int, int]] = set()  # (operation_id, device_geofence_id)
```

Add new method after `_get_or_create_device`:
```python
    async def _auto_register_geofences(
        self, session: AsyncSession, device_groups: dict[str, list[dict]]
    ) -> None:
        """Auto-register new geofence IDs seen in telemetry."""
        for imei, rows in device_groups.items():
            operation_id = self._device_operation_cache.get(imei)
            if operation_id is None:
                continue

            for row in rows:
                gf_id = row.get("geofence_id")
                if not gf_id or gf_id <= 0:
                    continue

                cache_key = (operation_id, gf_id)
                if cache_key in self._geofence_registry_cache:
                    continue

                try:
                    await session.execute(
                        text(
                            "INSERT INTO operation_geofences (operation_id, device_geofence_id, status) "
                            "VALUES (:op_id, :gf_id, 'pending') "
                            "ON CONFLICT (operation_id, device_geofence_id) DO NOTHING"
                        ),
                        {"op_id": operation_id, "gf_id": gf_id},
                    )
                    self._geofence_registry_cache.add(cache_key)
                except Exception as e:
                    logger.warning(f"Failed to auto-register geofence {gf_id} for operation {operation_id}: {e}")
```

Add import at the top of writer.py:
```python
from sqlalchemy import text
```

Modify `_get_or_create_device` to also populate `_device_operation_cache`. After the line `self._device_tenant_cache[imei] = device.tenant_id` (~line 237), add:
```python
        # Cache operation_id via vehicle relationship
        if imei not in self._device_operation_cache:
            result = await session.execute(
                text("SELECT v.operation_id FROM vehicles v WHERE v.current_device_id = :dev_id"),
                {"dev_id": device.id},
            )
            op_row = result.first()
            self._device_operation_cache[imei] = op_row[0] if op_row else None
```

Modify the `flush` method: after the bulk insert (`await session.execute(Telemetry.__table__.insert(), bulk_data)`), add:
```python
                    # Auto-register new geofences
                    await self._auto_register_geofences(session, device_groups)
```

**Step 3: Verify build**

Run: `cd ingestor && python -c "from src.database.models import OperationGeofence; print('OK')"`
Expected: `OK`

**Step 4: Commit**

```bash
git add ingestor/src/database/writer.py ingestor/src/database/models.py
git commit -m "feat(ingestor): auto-register geofences from telemetry data"
```

---

## Task 8: Web — Admin Geofence Management Page

**Files:**
- Create: `web/app/admin/operation-geofences/page.tsx`
- Modify: `web/app/admin/graphql/queries.ts` (add queries)
- Modify: `web/app/admin/graphql/mutations.ts` (add mutation)
- Modify: `web/app/admin/types/index.ts` (add types)

**Step 1: Add TypeScript types**

Add to `web/app/admin/types/index.ts`:

```typescript
export interface OperationGeofence {
  id: number;
  operationId: number;
  deviceGeofenceId: number;
  name: string | null;
  type: string | null;
  status: 'pending' | 'active' | 'inactive';
  createdAt: string;
  updatedAt: string;
}
```

**Step 2: Add GraphQL queries**

Add to `web/app/admin/graphql/queries.ts`:

```typescript
export const GET_OPERATION_GEOFENCES = gql`
  query GetOperationGeofences($operationId: ID!) {
    operationGeofences(operationId: $operationId) {
      id
      operationId
      deviceGeofenceId
      name
      type
      status
      createdAt
      updatedAt
    }
  }
`;

export const GET_GEOFENCE_TYPES = gql`
  query GetGeofenceTypes($operationId: ID!) {
    geofenceTypes(operationId: $operationId)
  }
`;
```

**Step 3: Add GraphQL mutation**

Add to `web/app/admin/graphql/mutations.ts`:

```typescript
export const UPDATE_OPERATION_GEOFENCE = gql`
  mutation UpdateOperationGeofence($id: ID!, $input: UpdateOperationGeofenceInput!) {
    updateOperationGeofence(id: $id, input: $input) {
      id
      name
      type
      status
      updatedAt
    }
  }
`;
```

**Step 4: Create the admin page**

File: `web/app/admin/operation-geofences/page.tsx`

Follow the pattern in `web/app/admin/vehicles/page.tsx`. This page will:
- Accept `operationId` as a query parameter
- Show a table of geofences with status badges
- Inline edit modal for name and type
- Autocomplete for type field using `geofenceTypes` query
- Pending count banner at top

This is a large component (~300 lines). Key sections:
- Operation selector dropdown
- Geofence table with columns: Device ID, Name, Type, Status, Actions
- Edit modal with name input + type autocomplete input
- Status badges: yellow=pending, green=active, gray=inactive
- Save handler that calls `updateOperationGeofence` mutation

**Step 5: Add navigation link**

Modify admin sidebar or operations page to include a link to `/admin/operation-geofences?operationId=X`.

**Step 6: Verify dev server**

Run: `cd web && npm run dev`
Expected: Page renders at `/admin/operation-geofences`.

**Step 7: Commit**

```bash
git add web/app/admin/operation-geofences/ \
       web/app/admin/graphql/queries.ts \
       web/app/admin/graphql/mutations.ts \
       web/app/admin/types/index.ts
git commit -m "feat(web): add admin geofence management page with autocomplete types"
```

---

## Task 9: Web — Install d3-sankey and Create Sankey Component

**Files:**
- Modify: `web/package.json` (add dependency)
- Create: `web/app/components/dashboard/SankeyChart.tsx`

**Step 1: Install d3-sankey**

Run: `cd web && npm install d3-sankey && npm install -D @types/d3-sankey`

**Step 2: Create the Sankey chart component**

File: `web/app/components/dashboard/SankeyChart.tsx`

This is a custom SVG component using d3-sankey for layout computation:

```typescript
'use client';

import React, { useMemo, useRef, useCallback } from 'react';
import {
  sankey,
  sankeyLinkHorizontal,
  SankeyGraph,
  SankeyNode,
  SankeyLink,
} from 'd3-sankey';

interface SankeyFlow {
  originGeofenceId: number;
  originName: string;
  destinationGeofenceId: number;
  destinationName: string;
  tripCount: number;
  avgTravelTimeSecs: number;
}

interface SankeyChartProps {
  flows: SankeyFlow[];
  width?: number;
  height?: number;
}

interface NodeDatum {
  id: string;
  name: string;
  side: 'origin' | 'destination';
}

interface LinkDatum {
  source: string;
  target: string;
  value: number;
  avgTravelTimeSecs: number;
}

// Color palette for nodes
const ORIGIN_COLOR = '#3B82F6';   // blue-500
const DEST_COLOR = '#10B981';     // emerald-500
const LINK_OPACITY = 0.3;
const LINK_HOVER_OPACITY = 0.6;

export function SankeyChart({ flows, width = 600, height = 400 }: SankeyChartProps) {
  const svgRef = useRef<SVGSVGElement>(null);

  const { nodes, links, sankeyData } = useMemo(() => {
    if (!flows.length) return { nodes: [], links: [], sankeyData: null };

    // Build unique nodes (prefix with side to avoid duplicates)
    const nodeMap = new Map<string, NodeDatum>();
    const linkList: LinkDatum[] = [];

    for (const f of flows) {
      const originId = `origin-${f.originGeofenceId}`;
      const destId = `dest-${f.destinationGeofenceId}`;

      if (!nodeMap.has(originId)) {
        nodeMap.set(originId, { id: originId, name: f.originName, side: 'origin' });
      }
      if (!nodeMap.has(destId)) {
        nodeMap.set(destId, { id: destId, name: f.destinationName, side: 'destination' });
      }

      linkList.push({
        source: originId,
        target: destId,
        value: f.tripCount,
        avgTravelTimeSecs: f.avgTravelTimeSecs,
      });
    }

    const nodesArray = Array.from(nodeMap.values());
    const nodeIndex = new Map(nodesArray.map((n, i) => [n.id, i]));

    const graph = {
      nodes: nodesArray.map((n) => ({ ...n })),
      links: linkList.map((l) => ({
        source: nodeIndex.get(l.source)!,
        target: nodeIndex.get(l.target)!,
        value: l.value,
        avgTravelTimeSecs: l.avgTravelTimeSecs,
      })),
    };

    const margin = { top: 10, right: 150, bottom: 10, left: 150 };
    const innerWidth = width - margin.left - margin.right;
    const innerHeight = height - margin.top - margin.bottom;

    const sankeyGenerator = sankey<NodeDatum, LinkDatum>()
      .nodeId((d: any) => d.id)
      .nodeWidth(20)
      .nodePadding(12)
      .extent([
        [margin.left, margin.top],
        [width - margin.right, height - margin.bottom],
      ]);

    const data = sankeyGenerator(graph as any);

    return { nodes: data.nodes, links: data.links, sankeyData: data };
  }, [flows, width, height]);

  if (!sankeyData || !flows.length) {
    return (
      <div className="flex items-center justify-center h-64 text-gray-500">
        Nenhum dado de viagem disponível para o período selecionado.
      </div>
    );
  }

  return (
    <div role="img" aria-label="Gráfico Sankey de origem e destino das viagens">
      <svg ref={svgRef} width={width} height={height} className="w-full h-auto">
        {/* Links */}
        <g>
          {links.map((link: any, i: number) => {
            const path = sankeyLinkHorizontal()(link);
            if (!path) return null;
            const source = link.source as any;
            const target = link.target as any;
            return (
              <g key={i}>
                <path
                  d={path}
                  fill="none"
                  stroke="#94A3B8"
                  strokeWidth={Math.max(1, link.width)}
                  strokeOpacity={LINK_OPACITY}
                  className="transition-all hover:stroke-opacity-60"
                  tabIndex={0}
                  role="graphics-symbol"
                  aria-label={`${source.name} para ${target.name}: ${link.value} viagens`}
                >
                  <title>
                    {`${source.name} → ${target.name}\n${link.value} viagens\nTempo médio: ${Math.round(link.avgTravelTimeSecs / 60)} min`}
                  </title>
                </path>
              </g>
            );
          })}
        </g>

        {/* Nodes */}
        <g>
          {nodes.map((node: any, i: number) => {
            const color = node.side === 'origin' ? ORIGIN_COLOR : DEST_COLOR;
            const isOrigin = node.side === 'origin';
            const totalTrips = (node.sourceLinks || node.targetLinks || [])
              .reduce((sum: number, l: any) => sum + l.value, 0);

            return (
              <g key={i}>
                <rect
                  x={node.x0}
                  y={node.y0}
                  width={node.x1 - node.x0}
                  height={Math.max(1, node.y1 - node.y0)}
                  fill={color}
                  rx={3}
                  tabIndex={0}
                  role="graphics-symbol"
                  aria-label={`${node.name}: ${totalTrips} viagens`}
                >
                  <title>{`${node.name}\n${totalTrips} viagens`}</title>
                </rect>
                <text
                  x={isOrigin ? (node.x0 ?? 0) - 6 : (node.x1 ?? 0) + 6}
                  y={((node.y0 ?? 0) + (node.y1 ?? 0)) / 2}
                  dy="0.35em"
                  textAnchor={isOrigin ? 'end' : 'start'}
                  className="text-xs fill-gray-700"
                >
                  {node.name} ({totalTrips})
                </text>
              </g>
            );
          })}
        </g>
      </svg>
    </div>
  );
}
```

**Step 3: Commit**

```bash
git add web/package.json web/package-lock.json web/app/components/dashboard/SankeyChart.tsx
git commit -m "feat(web): add Sankey chart component with d3-sankey layout"
```

---

## Task 10: Web — Dashboard Trips Page

**Files:**
- Create: `web/app/dashboard/trips/page.tsx`
- Create: `web/app/lib/graphql/trips.ts` (GraphQL queries)
- Modify: `web/app/components/dashboard/Sidebar.tsx:32-39` (add nav item)

**Step 1: Add GraphQL queries for trips**

File: `web/app/lib/graphql/trips.ts`

```typescript
import { gql } from '@apollo/client';

export const GET_TRIPS = gql`
  query GetTrips($input: TripsFilterInput!) {
    trips(input: $input) {
      items {
        id
        vehicleId
        vehiclePlate
        originGeofenceId
        originName
        originType
        destinationGeofenceId
        destinationName
        destinationType
        loadStartAt
        loadEndAt
        unloadStartAt
        unloadEndAt
        queueTimeSecs
        loadingTimeSecs
        travelTimeSecs
        totalCycleTimeSecs
        status
      }
      total
      unclassifiedCount
    }
  }
`;

export const GET_TRIPS_SANKEY = gql`
  query GetTripsSankey($input: TripsFilterInput!) {
    tripsSankey(input: $input) {
      flows {
        originGeofenceId
        originName
        destinationGeofenceId
        destinationName
        tripCount
        avgTravelTimeSecs
      }
      computedAt
      unclassifiedCount
    }
  }
`;
```

**Step 2: Add sidebar navigation item**

Modify `web/app/components/dashboard/Sidebar.tsx`. Add import:
```typescript
import { Truck } from 'lucide-react';
```

Add to `navItems` array (after the `telemetry` entry):
```typescript
  { id: 'trips', label: 'Viagens', icon: Truck, href: '/dashboard/trips' },
```

**Step 3: Create the trips page**

File: `web/app/dashboard/trips/page.tsx`

This is the main dashboard page (~400 lines). Key sections:
- Filter bar: operation selector, date range (start/end date inputs), vehicle selector (optional)
- Sankey chart section using `<SankeyChart>` component
- Unclassified trips counter with link to admin geofences
- Trip table with columns: Vehicle, Origin, Destination, Start, End, Total Time, Status
- Accessibility: complementary data table below Sankey with same flow data
- Loading states with pulse animations
- Empty states with helpful messages

Use `useQuery` from Apollo Client for both `GET_TRIPS` and `GET_TRIPS_SANKEY` queries.
Use `GET_MY_OPERATIONS` (existing query in `web/app/lib/graphql/`) for the operation selector.

**Step 4: Verify dev server**

Run: `cd web && npm run dev`
Expected: Page renders at `/dashboard/trips` with Sankey chart and trip table.

**Step 5: Commit**

```bash
git add web/app/dashboard/trips/ \
       web/app/lib/graphql/trips.ts \
       web/app/components/dashboard/Sidebar.tsx
git commit -m "feat(web): add dashboard trips page with Sankey chart and trip table"
```

---

## Task 11: Integration Testing & Deployment

**Step 1: Build all services**

```bash
cd platform && npm run build
cd ../web && npm run build
cd ../ingestor && python -m py_compile src/database/writer.py
```

Expected: All builds succeed.

**Step 2: Verify GraphQL schema**

Start the platform and check that the schema includes the new types:

```bash
cd platform && npm run start:dev
# In another terminal, check schema.gql for new types:
grep -E "operationGeofences|trips|tripsSankey|SankeyFlow|OperationGeofence" platform/src/schema.gql
```

Expected: All new types and queries appear in the generated schema.

**Step 3: Commit the generated schema**

```bash
git add platform/src/schema.gql
git commit -m "chore(platform): update generated GraphQL schema with trips and geofences types"
```

**Step 4: Deploy to VPS**

```bash
git push origin main
# On VPS:
cd ~/projects/minefy-tcp && git pull --ff-only && bash scripts/deploy.sh
```

Expected: All containers rebuild and start healthy. Migrations run automatically on platform start.
