---
name: cross-service-contract-check
description: Use whenever a change in one service might affect another — verify GraphQL schema sync between platform and web codegen, shared-types alignment across ingestor/platform/web, multi-tenant scoping in new platform queries, migration coverage for entity changes, and absence of sensitive data in logs. Trigger after platform schema changes, shared-types edits, new queries/resolvers, or any cross-service feature.
---

# Cross-Service Contract Check

Project bugs live at the boundaries between services. This skill is the systematic checklist to detect inconsistencies before they reach production.

## When to apply

- After any change in `platform/src/` that affects GraphQL schema
- After any change in `shared-types/`
- After adding/removing queries, mutations, resolvers, entities
- Before any commit that touches more than one service

## Check 1: GraphQL schema ↔ codegen ↔ frontend

**Bug symptom:** platform changes schema, web keeps compiling with old types, runtime breaks with "Cannot read property X of undefined".

**Verification:**

1. Were there changes in `*.resolver.ts`, `*.entity.ts`, `dto/*.ts` files in platform?
2. If so, was `web/src/generated/graphql.ts` (or equivalent) regenerated?

```bash
# Compare timestamps
ls -la platform/src/**/*.resolver.ts | head -5
ls -la web/src/generated/

# Force regeneration
cd web && npm run generate:types

# After regeneration, check diff
git status web/src/generated/
```

3. If the diff in `web/src/generated/` is large, look for frontend consumers that use the modified types:

```bash
# Example: field "imei" was renamed to "deviceImei"
rg "\.imei\b" web/app/ web/components/
```

4. Web build must pass AFTER codegen:

```bash
cd web && npm run build
```

## Check 2: shared-types consistency

**Bug symptom:** shared type changed, but one of the services continues using the old version.

**Verification:**

1. Were there changes in `shared-types/`?
2. Do the consumers compile?

```bash
# Build shared-types
cd shared-types && npx tsc --noEmit

# Build consumers
cd platform && npx tsc --noEmit
cd web && npx tsc --noEmit
```

3. Does the ingestor (Python) also have corresponding models? Look for `dataclass`/`pydantic.BaseModel` that mirror shared types:

```bash
rg "class.*BaseModel" ingestor/src/
```

If so, update manually — ingestor does not consume shared-types.

## Check 3: Multi-tenant scoping

**Bug symptom:** new query forgets `tenantId` filter, leaks data across clients.

**Verification:**

1. Which service/repository files were changed in `platform/src/`?

```bash
git diff --name-only main...HEAD -- platform/src/ | rg "service\.ts|resolver\.ts"
```

2. For each file, open and look for:
   - Every `repository.find*`, `repository.createQueryBuilder` call must reference `tenantId`
   - Every new method must accept `tenantId` as a parameter
   - Every new resolver must use `@CurrentTenant()`

3. Look for suspicious patterns:

```bash
# Queries WITHOUT tenantId (heuristic — may have false positives)
rg "createQueryBuilder|repository\.find" platform/src/ | rg -v "tenantId"
```

4. For each match, manually validate that tenant scoping exists (possibly via JOIN, possibly via subquery).

## Check 4: Migration coverage

**Bug symptom:** entity changed, migration forgotten, next deploy fails.

**Verification:**

1. Were there changes in `platform/src/entities/*.entity.ts`?
2. Were there new migrations in `platform/src/migrations/`?
3. If entity changed and no new migration → BLOCKER.

```bash
git diff --name-only main...HEAD -- platform/src/entities/
git diff --name-only main...HEAD -- platform/src/migrations/
```

4. Same check for ingestor:

```bash
git diff --name-only main...HEAD -- ingestor/src/database/
git diff --name-only main...HEAD -- ingestor/alembic/versions/
```

5. For new migrations, verify:
   - SQL makes sense (visual review)
   - `down()`/`downgrade()` exists when reversal is trivial
   - Nothing breaks on a DB with existing data

## Check 5: Sensitive logs

**Bug symptom:** JWT, password, or full payload appears in production log.

**Verification:**

```bash
# TypeScript
git diff main...HEAD -- platform/ web/ | rg "console\.log|logger\.(info|debug)" | rg -i "token|password|secret|jwt|payload"

# Python
git diff main...HEAD -- ingestor/ | rg "logger\.(info|warning|error)" | rg -i "token|password|secret|payload"
```

For any match, ask the responsible engineer to remove or downgrade to DEBUG with obfuscation.

## Check 6: REST endpoints (rare)

GraphQL is the primary API. REST only for health, auth, webhooks. If there is a new REST endpoint:

- Is it one of the allowed cases? If not, question it.
- Has auth guard?
- Has multi-tenant scoping?
- Has integration test?

## Expected output

```
CROSS-SERVICE CONTRACT CHECK
=============================

GraphQL schema sync:
- platform schema changed: YES (4 resolvers, 2 entities)
- web codegen ran: YES (15 lines changed in src/generated/graphql.ts)
- web build post-codegen: ✅
- affected frontend consumers: 3 files verified, all OK

shared-types:
- changes: none
- status: ✅

Multi-tenant scoping:
- new queries: 2 (devices.service.ts, telemetry.service.ts)
- both filter by tenantId: ✅
- DataLoader keys include tenantId: ✅

Migrations:
- entities changed: 2
- new migrations: 1 (AddDeviceLastSeen) — covers both? ✅
- ingestor: no changes

Sensitive logs:
- no matches

Verdict: APPROVED for commit
```

If any check fails → report to techlead, indicate which agent should fix it.
