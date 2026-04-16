---
name: cross-service-contract-check
description: Use whenever a change in one service might affect another — verify GraphQL schema sync between platform and web codegen, shared-types alignment across ingestor/platform/web, multi-tenant scoping in new platform queries, migration coverage for entity changes, and absence of sensitive data in logs. Trigger after platform schema changes, shared-types edits, new queries/resolvers, or any cross-service feature.
---

# Cross-Service Contract Check

Bugs do projeto vivem nas fronteiras entre serviços. Esta skill é o checklist sistemático para detectar inconsistências antes que cheguem em produção.

## Quando aplicar

- Após qualquer mudança em `platform/src/` que afeta GraphQL schema
- Após qualquer mudança em `shared-types/`
- Após adicionar/remover queries, mutations, resolvers, entities
- Antes de qualquer commit que toca mais de um serviço

## Check 1: GraphQL schema ↔ codegen ↔ frontend

**Sintoma de bug:** platform muda schema, web continua compilando com tipos antigos, runtime quebra com "Cannot read property X of undefined".

**Verificação:**

1. Houve mudança em arquivos `*.resolver.ts`, `*.entity.ts`, `dto/*.ts` no platform?
2. Se sim, `web/src/generated/graphql.ts` (ou equivalente) foi regenerado?

```bash
# Comparar timestamps
ls -la platform/src/**/*.resolver.ts | head -5
ls -la web/src/generated/

# Forçar regeneração
cd web && npm run generate:types

# Após regenerar, verificar diff
git status web/src/generated/
```

3. Se o diff em `web/src/generated/` é grande, procure pelos consumidores no frontend que usam os tipos modificados:

```bash
# Exemplo: campo "imei" foi renomeado para "deviceImei"
rg "\.imei\b" web/app/ web/components/
```

4. Build do web tem que passar APÓS o codegen:

```bash
cd web && npm run build
```

## Check 2: shared-types coerência

**Sintoma de bug:** tipo compartilhado mudou, mas um dos serviços continua usando a versão antiga.

**Verificação:**

1. Houve mudança em `shared-types/`?
2. Os consumidores compilam?

```bash
# Build do shared-types
cd shared-types && npx tsc --noEmit

# Build dos consumidores
cd platform && npx tsc --noEmit
cd web && npx tsc --noEmit
```

3. O ingestor (Python) também tem modelos correspondentes? Procure por `dataclass`/`pydantic.BaseModel` que espelham tipos compartilhados:

```bash
rg "class.*BaseModel" ingestor/src/
```

Se sim, atualize manualmente — ingestor não consome shared-types.

## Check 3: Multi-tenant scoping

**Sintoma de bug:** query nova esquece filtro `tenantId`, vaza dados entre clientes.

**Verificação:**

1. Quais arquivos de service/repository foram alterados em `platform/src/`?

```bash
git diff --name-only main...HEAD -- platform/src/ | rg "service\.ts|resolver\.ts"
```

2. Para cada arquivo, abra e procure:
   - Toda chamada `repository.find*`, `repository.createQueryBuilder` deve referenciar `tenantId`
   - Todo método novo deve aceitar `tenantId` como parâmetro
   - Todo resolver novo deve usar `@CurrentTenant()`

3. Procure por padrões suspeitos:

```bash
# Queries SEM tenantId (heurística — pode ter falsos positivos)
rg "createQueryBuilder|repository\.find" platform/src/ | rg -v "tenantId"
```

4. Para cada match, valide manualmente que tenant scoping existe (talvez via JOIN, talvez via subquery).

## Check 4: Migration coverage

**Sintoma de bug:** entity mudou, migration esquecida, próximo deploy falha.

**Verificação:**

1. Houve mudança em `platform/src/entities/*.entity.ts`?
2. Houve migration nova em `platform/src/migrations/`?
3. Se entity mudou e nenhuma migration nova → BLOQUEADOR.

```bash
git diff --name-only main...HEAD -- platform/src/entities/
git diff --name-only main...HEAD -- platform/src/migrations/
```

4. Mesma checagem para ingestor:

```bash
git diff --name-only main...HEAD -- ingestor/src/database/
git diff --name-only main...HEAD -- ingestor/alembic/versions/
```

5. Para migrations novas, verifique:
   - SQL tem sentido (revisão visual)
   - Existe `down()`/`downgrade()` quando reversão é trivial
   - Nada quebra em DB com dados existentes

## Check 5: Logs sensíveis

**Sintoma de bug:** JWT, password ou payload completo aparece em log de produção.

**Verificação:**

```bash
# TypeScript
git diff main...HEAD -- platform/ web/ | rg "console\.log|logger\.(info|debug)" | rg -i "token|password|secret|jwt|payload"

# Python
git diff main...HEAD -- ingestor/ | rg "logger\.(info|warning|error)" | rg -i "token|password|secret|payload"
```

Para qualquer match, peça ao engenheiro responsável para remover ou rebaixar para DEBUG com ofuscação.

## Check 6: REST endpoints (raros)

GraphQL é a API primária. REST só para health, auth, webhooks. Se há endpoint REST novo:

- É um dos casos permitidos? Senão, questionar.
- Tem auth guard?
- Tem multi-tenant scoping?
- Tem teste de integração?

## Output esperado

```
CROSS-SERVICE CONTRACT CHECK
=============================

GraphQL schema sync:
- platform schema mudou: SIM (4 resolvers, 2 entities)
- web codegen rodou: SIM (15 linhas mudaram em src/generated/graphql.ts)
- web build pós-codegen: ✅
- consumidores frontend afetados: 3 arquivos verificados, todos OK

shared-types:
- mudanças: nenhuma
- status: ✅

Multi-tenant scoping:
- novas queries: 2 (devices.service.ts, telemetry.service.ts)
- ambas filtram por tenantId: ✅
- DataLoader keys incluem tenantId: ✅

Migrations:
- entities mudadas: 2
- migrations novas: 1 (AddDeviceLastSeen) — cobre as duas? ✅
- ingestor: nenhuma mudança

Logs sensíveis:
- nenhum match

Veredito: APROVADO para commit
```

Se qualquer check falha → reporte ao techlead, indique qual agente deve corrigir.
