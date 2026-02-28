# DataLoader Implementation

## Overview

Esta implementação utiliza DataLoaders para resolver o problema N+1 em resolvers GraphQL.

## O Problema N+1

Sem DataLoader:
- Query GraphQL retorna 50 veículos
- Cada veículo precisa da operação (campo `operation`)
- Resultado: 1 query para veículos + 50 queries para operações = **51 queries**

Com DataLoader:
- Query GraphQL retorna 50 veículos
- DataLoader agrupa todas as requisições de operações
- Resultado: 1 query para veículos + 1 query batch para operações = **2 queries**

## Estrutura

```
src/graphql/loaders/
├── dataloader.module.ts    # Módulo NestJS com todos os loaders
├── index.ts                # Exportações públicas
├── operation.loader.ts     # Loader para entidades Operation
├── vehicle.loader.ts       # Loader para entidades Vehicle
├── device.loader.ts        # Loader para entidades Device
├── user.loader.ts          # Loader para entidades User
├── tenant.loader.ts        # Loader para entidades Tenant
└── telemetry.loader.ts     # Loader para entidades Telemetry
```

## Uso nos Resolvers

### Importando o Módulo

```typescript
import { DataloaderModule } from '../graphql/loaders/dataloader.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([Vehicle]),
    DataloaderModule,  // Adicione isso
  ],
  providers: [VehiclesResolver, VehiclesService],
})
export class VehiclesModule {}
```

### Usando em Field Resolvers

```typescript
@Resolver(() => Vehicle)
export class VehiclesResolver {
  constructor(
    private readonly operationLoader: OperationLoader,
    private readonly deviceLoader: DeviceLoader,
  ) {}

  @ResolveField(() => Operation)
  async operation(@Parent() vehicle: VehicleEntity) {
    // Usa DataLoader - batch automático
    return this.operationLoader.load(vehicle.operationId);
  }

  @ResolveField(() => Device, { nullable: true })
  async currentDevice(@Parent() vehicle: VehicleEntity) {
    if (!vehicle.currentDeviceId) return null;
    return this.deviceLoader.load(vehicle.currentDeviceId);
  }
}
```

## Características

### 1. Batching
Múltiplas requisições ao mesmo loader em um único tick do event loop são agrupadas em uma única query SQL.

### 2. Caching
Resultados são cacheados por requisição (REQUEST scope). A mesma entidade solicitada múltiplas vezes retorna do cache.

### 3. Logs de Debug
Em ambiente de desenvolvimento, logs mostram quando o batching ocorre:
```
Loading operations batch: [1, 2, 3, 4, 5]
Fetched 5 operations from database
```

## Testes

Execute os testes específicos:
```bash
npm test -- --testPathPatterns="vehicles.resolver|users.resolver"
```

Os testes verificam:
- Resolvers usam DataLoaders corretamente
- Queries são agrupadas (batching)
- Cache funciona por requisição

## Configuração de Cache

O cache é **desabilitado em desenvolvimento** para facilitar debugging:
```typescript
{
  cache: process.env.NODE_ENV === 'production',
}
```

Em produção, o cache está ativo para maximizar performance.

## Adicionando Novos Loaders

1. Crie o loader em `src/graphql/loaders/nome.loader.ts`
2. Adicione ao `DataloaderModule` (imports, providers, exports)
3. Exporte em `src/graphql/loaders/index.ts`
4. Atualize os resolvers para usar o novo loader

Exemplo de loader:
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
