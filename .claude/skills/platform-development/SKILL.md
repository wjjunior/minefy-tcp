---
name: platform-development
description: Use whenever working on the NestJS platform API for minefy-tcp — modules, services, resolvers, TypeORM entities, GraphQL schema, JWT authentication, multi-tenant scoping, Bull queues, WebSocket gateway, or TypeORM migrations. Trigger on terms like "platform", "NestJS", "GraphQL", "resolver", "TypeORM", "entity", "tenant", "JWT", "module".
---

# Platform Development Patterns

## Stack

- NestJS 10
- TypeScript (strict, no `any`)
- TypeORM with PostgreSQL 16 + PostGIS
- GraphQL via Apollo (code-first, schema generated from resolvers)
- JWT auth (access + refresh tokens)
- Bull queues (Redis)
- WebSocket gateway

## Layout

```
platform/src/
├── main.ts                # bootstrap
├── app.module.ts          # root module
├── entities/              # TYPEORM ENTITIES (ALL here, not inside modules)
├── auth/                  # JWT, guards, decorators
├── devices/               # each domain: module + service + resolver
├── telemetry/
├── vehicles/
├── operations/
├── geofences/
├── alert-rules/
├── alert-engine/
├── alert-events/
├── alert-notifications/
├── tenants/
├── users/
├── admin/
├── dashboard/
├── trips/
├── graphql/               # Apollo config + dataloaders
├── websocket/             # gateway
├── health/                # REST health endpoint
├── common/                # shared guards, decorators, pipes
├── migrations/            # TypeORM migrations
└── types/                 # internal shared types
```

## Module pattern (do NOT deviate)

Each domain = 1 folder with:

```
devices/
├── devices.module.ts      # @Module({ providers, exports })
├── devices.service.ts     # @Injectable, business logic
├── devices.resolver.ts    # @Resolver, thin, delegates to service
├── dto/                   # InputTypes, ArgsTypes
└── tests/ or *.spec.ts
```

The entity (`device.entity.ts`) lives in `entities/`, NOT inside `devices/`.

## Multi-tenant scoping (LAW)

**Every query MUST filter by `tenantId`.** Leaking across tenants = security incident.

Patterns:

```typescript
// Service method
async findAll(tenantId: string): Promise<Device[]> {
  return this.deviceRepo.find({ where: { tenantId } });
}

// Resolver — gets tenantId from JWT context
@Query(() => [Device])
async devices(@CurrentTenant() tenantId: string): Promise<Device[]> {
  return this.devicesService.findAll(tenantId);
}
```

In queries with JOIN, filter by `tenantId` on ALL involved tables:

```typescript
this.deviceRepo
  .createQueryBuilder('d')
  .innerJoin('d.vehicle', 'v', 'v.tenantId = :tenantId', { tenantId })
  .where('d.tenantId = :tenantId', { tenantId })
  .getMany();
```

DataLoader MUST include `tenantId` in the key:

```typescript
const key = `${tenantId}:${entityId}`;
```

## GraphQL (code-first)

- Schema is generated from `@ObjectType()`, `@InputType()`, `@Resolver()`
- The `schema.gql` file is generated at build/start
- When schema changes, **notify web-engineer to run codegen**

```typescript
@ObjectType()
export class Device {
  @Field(() => ID)
  id: string;

  @Field()
  imei: string;
}

@Resolver(() => Device)
export class DevicesResolver {
  constructor(private readonly devicesService: DevicesService) {}

  @Query(() => [Device])
  async devices(@CurrentTenant() tenantId: string): Promise<Device[]> {
    return this.devicesService.findAll(tenantId);
  }
}
```

## TypeORM entities

```typescript
@Entity('devices')
export class Device {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  @Index()
  tenantId: string;

  @Column()
  imei: string;

  @ManyToOne(() => Vehicle, { lazy: true })  // lazy or explicit, NEVER eager by default
  vehicle: Promise<Vehicle>;

  @CreateDateColumn()
  createdAt: Date;
}
```

Rules:
- Table name snake_case plural (`devices`, `alert_rules`)
- Column snake_case (but TypeScript uses camelCase via project naming strategy)
- Always `@Index()` on `tenantId`
- Always `@Index()` on columns used in frequent filters
- Do NOT use `eager: true` (performance/invisible N+1)

## Migrations

```bash
# Generate
cd platform && npx typeorm migration:generate -d src/datasource.ts src/migrations/AddDeviceLastSeen

# Apply
cd platform && npx typeorm migration:run -d src/datasource.ts

# Revert
cd platform && npx typeorm migration:revert -d src/datasource.ts
```

Rules:
- NEVER `synchronize: true` in production config
- Always review the generated SQL
- New migration when changing entity, no exceptions
- Reversibility: implement `down()` when trivial

## Auth (JWT)

- Short-lived access token, long-lived refresh token
- `JWT_SECRET` and `JWT_REFRESH_SECRET` via env, NEVER hardcoded
- Default guard: `@UseGuards(JwtAuthGuard)` on protected resolvers
- Roles: `@Roles('admin')` + `RolesGuard`
- Tenant: `@CurrentTenant()` decorator extracts from JWT

## Common mistakes

- Forgetting `tenantId` filter in new query
- Adding resolver but forgetting providers/exports in module
- Changing entity without generating migration
- `eager: true` on large relation
- Using `any` to escape typing
- Logging JWT/refresh token (NEVER)
- Coupling business logic directly in resolver
- Creating entity inside module folder (goes in `entities/`)

## Quality gates

```bash
cd platform && npx tsc --noEmit
cd platform && npx jest
cd platform && npx eslint "{src,test}/**/*.ts" --fix
```

For GraphQL schema changes, flag: "web/ needs to run `npm run generate:types`".

## Useful commands

```bash
# Dev
cd platform && npm run start:dev

# Build
cd platform && npx tsc -p tsconfig.build.json

# Migration
cd platform && npx typeorm migration:generate -d src/datasource.ts src/migrations/Name
```
