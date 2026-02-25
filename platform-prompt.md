# Task: Implement MNY-7 Multi-tenancy + Auth for Minefy Platform (NestJS)

You are working in /data/projects/minefy-tcp on branch `feature/MNY-7-multi-tenancy-auth`.

## Context
This is a fleet tracking monorepo. The `ingestor/` (Python) already exists. You need to create `platform/` (NestJS + TypeScript) with multi-tenancy, JWT auth, RLS, and RBAC.

Read these files for full context:
- `docs/GRIMOIRE.md` — full project spec including data model, roles, GraphQL schema
- `docs/tech-specs/MNY-6-modelo-dados-migrations.md` — existing DB schema details
- `ingestor/src/database/models.py` — existing SQLAlchemy models (the DB schema is already created via Alembic migrations)
- `docker-compose.yml` — existing services (PostgreSQL 16 + PostGIS, Redis 7)
- `.env.example` — env vars

## Important: The database schema already exists!
The Alembic migrations in `ingestor/alembic/versions/` already created all tables (tenants, users, devices, vehicles, operations, telemetry, etc.). The Platform (NestJS) connects to the SAME PostgreSQL database. Do NOT create new migrations — use TypeORM entities that MAP to the existing tables.

## 4 Stories to implement (commit after each one):

### Story 1: MNY-39 — Setup Platform NestJS + TypeORM
- Initialize NestJS project in `platform/` with TypeScript strict
- Configure TypeORM to connect to the existing PostgreSQL (use env vars from docker-compose)
- Create TypeORM entities that MAP to ALL existing tables (tenants, contracts, operations, users, user_operations, devices, vehicles, telemetry, geofences, alert_rules, alert_events, connection_logs). Use `synchronize: false` since tables already exist.
- Add Dockerfile for the platform service
- Add platform service to docker-compose.yml (port 3000)
- Add health check endpoint
- Commit: "feat(platform): MNY-39 setup NestJS + TypeORM entities"

### Story 2: MNY-43 — Auth Module (JWT + Passport)
- Auth module with JWT strategy (access token 15min, refresh token 7d)
- Login endpoint: POST /auth/login (email + password, bcrypt verify)
- Refresh endpoint: POST /auth/refresh
- JWT payload: { sub: userId, tenantId, role, email }
- Passport JWT guard as default global guard
- Public decorator for unprotected routes
- Register the User entity properly
- Commit: "feat(platform): MNY-43 auth module JWT + Passport"

### Story 3: MNY-50 — RLS (Row Level Security) + Tenant Isolation
- Create a TenantGuard that extracts tenantId from JWT and sets it on request
- Create a TenantInterceptor/middleware that automatically filters all queries by tenant_id
- Use TypeORM subscribers or query builders to enforce tenant isolation
- Create a TenantContext (using AsyncLocalStorage or cls-hooked) so any repository call automatically gets tenant_id
- Super_admin role bypasses tenant filter (can see all tenants)
- Commit: "feat(platform): MNY-50 RLS tenant isolation"

### Story 4: MNY-55 — Roles + Permissions (RBAC)
- Create roles enum: super_admin, owner, admin, operator, viewer
- Create a @Roles() decorator
- Create a RolesGuard that checks JWT role against required roles
- Permission matrix:
  - super_admin: all access, cross-tenant
  - owner: full access within own tenant
  - admin: manage users, operations, devices, vehicles, alerts, geofences within tenant
  - operator: read operations (assigned only), manage alerts within assigned operations
  - viewer: read-only on assigned operations
- Operation-level access: operator/viewer can only access operations they're assigned to (via user_operations table)
- Commit: "feat(platform): MNY-55 RBAC roles + permissions"

## Technical Requirements
- Node.js 22, NestJS 10+, TypeORM 0.3+
- Use class-validator and class-transformer
- Use @nestjs/passport, @nestjs/jwt, passport-jwt, bcrypt
- Proper error handling with NestJS exception filters
- Use .env for config (ConfigModule)
- All TypeORM entities must use `synchronize: false`
- Table names must match existing schema exactly (snake_case)

## After all stories
- Ensure `npm run build` passes
- Ensure basic structure is clean
- Do NOT run tests against DB (no DB available), but ensure compilation works

## Git
- Commit incrementally after each story with the messages specified above
- Use: git add -A && git commit -m "message"
