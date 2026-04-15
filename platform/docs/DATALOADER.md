# DataLoader Implementation

## Overview

This implementation uses DataLoaders to solve the N+1 problem in GraphQL resolvers.

## The N+1 Problem

Without DataLoader:
- A GraphQL query returns 50 vehicles
- Each vehicle needs its operation (the `operation` field)
- Result: 1 query for vehicles + 50 queries for operations = **51 queries**

With DataLoader:
- A GraphQL query returns 50 vehicles
- DataLoader batches all operation requests
- Result: 1 query for vehicles + 1 batch query for operations = **2 queries**

## Structure

```
src/graphql/loaders/
├── dataloader.module.ts    # NestJS module with all loaders
├── index.ts                # Public exports
├── operation.loader.ts     # Loader for Operation entities
├── vehicle.loader.ts       # Loader for Vehicle entities
├── device.loader.ts        # Loader for Device entities
├── user.loader.ts          # Loader for User entities
├── tenant.loader.ts        # Loader for Tenant entities
└── telemetry.loader.ts     # Loader for Telemetry entities
```

## Usage in Resolvers

### Importing the Module

```typescript
import { DataloaderModule } from '../graphql/loaders/dataloader.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([Vehicle]),
    DataloaderModule,  // Add this
  ],
  providers: [VehiclesResolver, VehiclesService],
})
export class VehiclesModule {}
```

### Using It in Field Resolvers

```typescript
@Resolver(() => Vehicle)
export class VehiclesResolver {
  constructor(
    private readonly operationLoader: OperationLoader,
    private readonly deviceLoader: DeviceLoader,
  ) {}

  @ResolveField(() => Operation)
  async operation(@Parent() vehicle: VehicleEntity) {
    // Uses DataLoader - automatic batching
    return this.operationLoader.load(vehicle.operationId);
  }

  @ResolveField(() => Device, { nullable: true })
  async currentDevice(@Parent() vehicle: VehicleEntity) {
    if (!vehicle.currentDeviceId) return null;
    return this.deviceLoader.load(vehicle.currentDeviceId);
  }
}
```

## Features

### 1. Batching
Multiple requests to the same loader within a single event-loop tick are grouped into a single SQL query.

### 2. Caching
Results are cached per request (REQUEST scope). The same entity requested multiple times is served from the cache.

### 3. Debug Logs
In the development environment, logs show when batching happens:
```
Loading operations batch: [1, 2, 3, 4, 5]
Fetched 5 operations from database
```

## Tests

Run the specific tests:
```bash
npm test -- --testPathPatterns="vehicles.resolver|users.resolver"
```

The tests verify:
- Resolvers use DataLoaders correctly
- Queries are batched
- Cache works per request

## Cache Configuration

The cache is **disabled in development** to make debugging easier:
```typescript
{
  cache: process.env.NODE_ENV === 'production',
}
```

In production, the cache is enabled to maximize performance.

## Adding New Loaders

1. Create the loader at `src/graphql/loaders/name.loader.ts`
2. Add it to `DataloaderModule` (imports, providers, exports)
3. Export it from `src/graphql/loaders/index.ts`
4. Update resolvers to use the new loader

Example loader:
```typescript
@Injectable({ scope: Scope.REQUEST })
export class MyEntityLoader {
  private readonly logger = new Logger(MyEntityLoader.name);
  public readonly loader: DataLoader<number, MyEntity | null>;

  constructor(
    @InjectRepository(MyEntity)
    private readonly repo: Repository<MyEntity>,
  ) {
    this.loader = new DataLoader<number, MyEntity | null>(
      async (ids: readonly number[]) => {
        this.logger.debug(`Loading batch: [${ids.join(', ')}]`);
        const entities = await this.repo.find({
          where: { id: In([...ids]) },
        });
        const map = new Map(entities.map(e => [e.id, e]));
        return ids.map(id => map.get(id) || null);
      },
      { cache: process.env.NODE_ENV === 'production' },
    );
  }

  async load(id: number): Promise<MyEntity | null> {
    return this.loader.load(id);
  }
}
```
