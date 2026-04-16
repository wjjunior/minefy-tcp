---
name: platform-development
description: Use whenever working on the NestJS platform API for minefy-tcp — modules, services, resolvers, TypeORM entities, GraphQL schema, JWT authentication, multi-tenant scoping, Bull queues, WebSocket gateway, or TypeORM migrations. Trigger on terms like "platform", "NestJS", "GraphQL", "resolver", "TypeORM", "entity", "tenant", "JWT", "module".
---

# Platform Development Patterns

## Stack

- NestJS 10
- TypeScript (strict, no `any`)
- TypeORM com PostgreSQL 16 + PostGIS
- GraphQL via Apollo (code-first, schema gerado a partir dos resolvers)
- JWT auth (access + refresh tokens)
- Bull queues (Redis)
- WebSocket gateway

## Layout

```
platform/src/
├── main.ts                # bootstrap
├── app.module.ts          # root module
├── entities/              # ENTIDADES TYPEORM (TODAS aqui, não dentro dos módulos)
├── auth/                  # JWT, guards, decorators
├── devices/               # cada domínio: module + service + resolver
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
├── graphql/               # config Apollo + dataloaders
├── websocket/             # gateway
├── health/                # REST health endpoint
├── common/                # guards, decorators, pipes compartilhados
├── migrations/            # TypeORM migrations
└── types/                 # tipos compartilhados internos
```

## Module pattern (NÃO desviar)

Cada domínio = 1 pasta com:

```
devices/
├── devices.module.ts      # @Module({ providers, exports })
├── devices.service.ts     # @Injectable, lógica de negócio
├── devices.resolver.ts    # @Resolver, fino, delega ao service
├── dto/                   # InputTypes, ArgsTypes
└── tests/ ou *.spec.ts
```

A entidade (`device.entity.ts`) vive em `entities/`, NÃO dentro de `devices/`.

## Multi-tenant scoping (LEI)

**Toda query DEVE filtrar por `tenantId`.** Vazamento entre tenants = incidente de segurança.

Padrões:

```typescript
// Service método
async findAll(tenantId: string): Promise<Device[]> {
  return this.deviceRepo.find({ where: { tenantId } });
}

// Resolver — pega tenantId do contexto JWT
@Query(() => [Device])
async devices(@CurrentTenant() tenantId: string): Promise<Device[]> {
  return this.devicesService.findAll(tenantId);
}
```

Em queries com JOIN, filtre por `tenantId` em TODAS as tabelas envolvidas:

```typescript
this.deviceRepo
  .createQueryBuilder('d')
  .innerJoin('d.vehicle', 'v', 'v.tenantId = :tenantId', { tenantId })
  .where('d.tenantId = :tenantId', { tenantId })
  .getMany();
```

DataLoader DEVE incluir `tenantId` na chave:

```typescript
const key = `${tenantId}:${entityId}`;
```

## GraphQL (code-first)

- Schema é gerado de `@ObjectType()`, `@InputType()`, `@Resolver()`
- O arquivo `schema.gql` é gerado em build/start
- Quando schema muda, **avise o web-engineer para rodar codegen**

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

  @ManyToOne(() => Vehicle, { lazy: true })  // lazy ou explícito, NUNCA eager por padrão
  vehicle: Promise<Vehicle>;

  @CreateDateColumn()
  createdAt: Date;
}
```

Regras:
- Nome de tabela snake_case plural (`devices`, `alert_rules`)
- Coluna snake_case (mas TypeScript usa camelCase via naming strategy do projeto)
- Sempre `@Index()` em `tenantId`
- Sempre `@Index()` em colunas usadas em filtros frequentes
- NÃO use `eager: true` (performance/N+1 invisível)

## Migrations

```bash
# Gerar
cd platform && npx typeorm migration:generate -d src/datasource.ts src/migrations/AddDeviceLastSeen

# Aplicar
cd platform && npx typeorm migration:run -d src/datasource.ts

# Reverter
cd platform && npx typeorm migration:revert -d src/datasource.ts
```

Regras:
- NUNCA `synchronize: true` em config de produção
- Revisar sempre o SQL gerado
- Migration nova ao mudar entity, sem exceção
- Reversibilidade: implemente `down()` quando trivial

## Auth (JWT)

- Access token curto, refresh token longo
- `JWT_SECRET` e `JWT_REFRESH_SECRET` via env, NUNCA hardcoded
- Guard padrão: `@UseGuards(JwtAuthGuard)` em resolvers protegidos
- Roles: `@Roles('admin')` + `RolesGuard`
- Tenant: `@CurrentTenant()` decorator extrai do JWT

## Erros comuns

- Esquecer filtro `tenantId` em query nova
- Adicionar resolver mas esquecer providers/exports no module
- Mudar entity sem gerar migration
- `eager: true` em relação grande
- Usar `any` para fugir de tipo
- Logar JWT/refresh token (NUNCA)
- Acoplar lógica de negócio direto no resolver
- Criar entity dentro de pasta do módulo (vai em `entities/`)

## Quality gates

```bash
cd platform && npx tsc --noEmit
cd platform && npx jest
cd platform && npx eslint "{src,test}/**/*.ts" --fix
```

Para mudança em schema GraphQL, sinalize: "web/ precisa rodar `npm run generate:types`".

## Comandos úteis

```bash
# Dev
cd platform && npm run start:dev

# Build
cd platform && npx tsc -p tsconfig.build.json

# Migration
cd platform && npx typeorm migration:generate -d src/datasource.ts src/migrations/Nome
```
