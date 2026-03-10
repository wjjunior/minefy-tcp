# Platform & Web Audit — Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Fix all bugs, inconsistencies, and unfinished features in platform (NestJS) and web (Next.js) apps. Remove mock data. Generate operational documentation.

**Architecture:** Hybrid approach — fix structural/cross-cutting issues first (auth, multi-tenancy), then audit and fix each user flow end-to-end (backend + frontend). Each phase produces a working, testable increment.

**Tech Stack:** NestJS 10 (GraphQL/Apollo), Next.js 14, TypeORM 0.3, PostgreSQL 16 + PostGIS, Redis 7, Leaflet, Recharts, TailwindCSS

**Environment:** Platform runs locally (`npm run start:dev` on port 3000), Web runs locally (`npm run dev` on port 3001), both point to VPS database. Ingestor runs on VPS producing real data.

---

## Phase 0: Mock Data Cleanup

### Task 0.1: Create cleanup migration for seed alert rules

**Files:**
- Read: `platform/src/migrations/1740750000001-SeedAlertRules.ts`
- Create: `platform/src/migrations/<timestamp>-RemoveSeedAlertRules.ts`

**Step 1: Read the seed migration to understand what was inserted**

Read `platform/src/migrations/1740750000001-SeedAlertRules.ts` — it inserts 4 alert rules:
- Speed limit (80 km/h)
- Vehicle offline (15 min)
- Geofence entry (vehicles 1,2,3)
- Battery low (20%)

**Step 2: Create a new migration to delete seed data**

```bash
cd platform && npx typeorm migration:create src/migrations/RemoveSeedAlertRules
```

**Step 3: Implement the cleanup migration**

The migration should delete alert rules that match the seed data patterns. Use the same WHERE conditions the seed down() method uses.

```typescript
import { MigrationInterface, QueryRunner } from 'typeorm';

export class RemoveSeedAlertRules1741500000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    // Delete seeded alert rules by matching their unique characteristics
    await queryRunner.query(`
      DELETE FROM alert_rules
      WHERE name IN (
        'Velocidade Excessiva',
        'Veículo Offline',
        'Entrada em Área Restrita',
        'Bateria Fraca'
      )
      AND created_at = updated_at
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // No rollback — seed data should not be re-inserted
  }
}
```

**Step 4: Run the migration**

```bash
cd platform && npx typeorm migration:run -d src/datasource.ts
```

**Step 5: Commit**

```bash
git add platform/src/migrations/
git commit -m "fix(platform): add migration to remove seeded alert rules"
```

---

### Task 0.2: Remove mock data from frontend pages

**Files:**
- Modify: `web/app/dashboard/page.tsx` (lines 15-27 — MOCK_OPERATIONS, MOCK_VEHICLES)
- Modify: `web/app/alerts/page.tsx` (lines 20-24 — MOCK_OPERATIONS)
- Modify: `web/app/geofences/page.tsx` (lines 21-25 — MOCK_OPERATIONS)
- Modify: `web/app/admin/page.tsx` (lines 99-249 — hardcoded stats and activity)
- Modify: `web/app/dashboard/layout.tsx` (line 13 — hardcoded operationId = '1')

**Step 1: Audit each file for mock data**

Read all 5 files. Identify every hardcoded array, constant, and placeholder value.

**Step 2: Replace mock operations with real GraphQL queries**

For `dashboard/page.tsx`, `alerts/page.tsx`, and `geofences/page.tsx`:
- Remove `MOCK_OPERATIONS` and `MOCK_VEHICLES` arrays
- Add a GraphQL query to fetch operations for the current user's tenant
- Use `useQuery` to fetch and pass real data to components

Example query to add:
```graphql
query GetMyOperations {
  operations {
    id
    name
  }
}
```

**Step 3: Replace hardcoded admin stats with real data**

For `admin/page.tsx`:
- Remove hardcoded stat numbers ("12 tenants", "48 users", etc.)
- Remove hardcoded recent activity entries
- Add GraphQL queries for admin stats (or show a simpler dashboard if queries don't exist yet)
- If admin stats queries don't exist in schema, create placeholder cards that say "N/A" until Phase 6

**Step 4: Fix hardcoded operationId in dashboard layout**

For `dashboard/layout.tsx`:
- Remove `operationId = '1'`
- Implement operation selection from user context or a selector component
- Store selected operation in React state/context

**Step 5: Verify no mock data remains**

```bash
cd web && grep -rn "MOCK_\|mock_\|hardcoded\|placeholder\|fake\|dummy" app/ --include="*.tsx" --include="*.ts"
```

**Step 6: Commit**

```bash
git add web/app/
git commit -m "fix(web): remove all mock data from frontend pages"
```

---

## Phase 1: Auth & Multi-tenancy

### Task 1.1: Fix CurrentUser decorator for GraphQL context

**Files:**
- Modify: `platform/src/auth/decorators/current-user.decorator.ts`

**Context:** The `@CurrentUser()` decorator uses `ctx.switchToHttp().getRequest()` which returns `undefined` in GraphQL context. It needs to handle both HTTP and GraphQL execution contexts.

**Step 1: Read the current decorator implementation**

Read `platform/src/auth/decorators/current-user.decorator.ts`.

**Step 2: Fix the decorator to support GraphQL context**

```typescript
import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { GqlExecutionContext } from '@nestjs/graphql';

export const CurrentUser = createParamDecorator(
  (data: unknown, ctx: ExecutionContext) => {
    // Try GraphQL context first
    try {
      const gqlCtx = GqlExecutionContext.create(ctx);
      const { req } = gqlCtx.getContext();
      if (req?.user) return req.user;
    } catch {
      // Not a GraphQL request
    }
    // Fallback to HTTP context
    const request = ctx.switchToHttp().getRequest();
    return request?.user;
  },
);
```

**Step 3: Verify the fix compiles**

```bash
cd platform && npx tsc --noEmit
```

**Step 4: Commit**

```bash
git add platform/src/auth/decorators/current-user.decorator.ts
git commit -m "fix(platform): support GraphQL context in CurrentUser decorator"
```

---

### Task 1.2: Fix JwtAuthGuard for GraphQL context

**Files:**
- Modify: `platform/src/auth/jwt-auth.guard.ts`

**Context:** The JWT guard also needs to extract requests from GraphQL context, not just HTTP.

**Step 1: Read the current guard**

Read `platform/src/auth/jwt-auth.guard.ts`.

**Step 2: Fix getRequest to handle GraphQL context**

The guard should override `getRequest()` to check GraphQL context:

```typescript
import { ExecutionContext, Injectable } from '@nestjs/common';
import { GqlExecutionContext } from '@nestjs/graphql';
import { AuthGuard } from '@nestjs/passport';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  getRequest(context: ExecutionContext) {
    try {
      const ctx = GqlExecutionContext.create(context);
      return ctx.getContext().req;
    } catch {
      return context.switchToHttp().getRequest();
    }
  }
}
```

**Step 3: Verify compilation**

```bash
cd platform && npx tsc --noEmit
```

**Step 4: Commit**

```bash
git add platform/src/auth/jwt-auth.guard.ts
git commit -m "fix(platform): support GraphQL context in JwtAuthGuard"
```

---

### Task 1.3: Fix AdminResolver — add missing guards

**Files:**
- Modify: `platform/src/admin/admin.resolver.ts` (line 54 — empty `@UseGuards()`)

**Context:** `@UseGuards()` is called with no arguments, meaning no authentication is enforced on admin operations. This is a **critical security issue**.

**Step 1: Read the admin resolver**

Read `platform/src/admin/admin.resolver.ts`.

**Step 2: Add JwtAuthGuard and RolesGuard to the class-level decorator**

```typescript
@UseGuards(JwtAuthGuard, RolesGuard)
@Resolver()
export class AdminResolver {
```

Ensure imports are present:
```typescript
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../common/rbac/roles.guard';
```

**Step 3: Verify all @Roles decorators have corresponding guards**

Check every method has proper `@Roles(UserRole.SUPER_ADMIN)` decorator.

**Step 4: Verify compilation**

```bash
cd platform && npx tsc --noEmit
```

**Step 5: Commit**

```bash
git add platform/src/admin/admin.resolver.ts
git commit -m "fix(platform): add JwtAuthGuard to AdminResolver (security fix)"
```

---

### Task 1.4: Fix TenantBaseRepository — prevent null tenant bypass

**Files:**
- Modify: `platform/src/common/tenant/tenant-base.repository.ts` (lines 25-26)

**Context:** When `getTenantId()` returns null, no filtering is applied, exposing all tenant data. This should throw an error for non-super-admin requests.

**Step 1: Read the repository**

Read `platform/src/common/tenant/tenant-base.repository.ts`.

**Step 2: Fix the null check**

When tenantId is null, the repository should either:
- Throw a ForbiddenException (if this is not a super_admin context)
- Or return unfiltered results only for super_admin

Read how super_admin is identified in context. If there's no role in context, the safest approach is to throw when tenantId is null.

**Step 3: Implement the fix**

The exact implementation depends on how the codebase identifies super_admin context. Read related files first, then apply the minimal fix.

**Step 4: Verify compilation and test**

```bash
cd platform && npx tsc --noEmit
```

**Step 5: Commit**

```bash
git add platform/src/common/tenant/
git commit -m "fix(platform): prevent data leak when tenant context is null"
```

---

### Task 1.5: Fix error handling — replace Error() with NestJS exceptions

**Files:**
- Modify: `platform/src/auth/auth.resolver.ts` (lines 71-72, 92, 119)
- Modify: `platform/src/users/users.resolver.ts` (lines 102, 105, 148, 151, 174, 176, 197, 199)
- Modify: `platform/src/alert-notifications/alert-notifications.resolver.ts` (lines 46, 71, 87, 146, 171)

**Step 1: Read all three files**

Identify every `throw new Error(...)` that should be a NestJS exception.

**Step 2: Replace with appropriate exceptions**

Mapping:
- `'User not found'` → `new NotFoundException('User not found')`
- `'Invalid token'` → `new BadRequestException('Invalid token')`
- `'Not authorized'` → `new ForbiddenException('Not authorized')`
- `findOneOrFail()` catches → `new NotFoundException('Resource not found')`

Add imports: `import { NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';`

**Step 3: Wrap findOneOrFail calls in try-catch**

```typescript
try {
  return await this.repo.findOneOrFail({ where: { id } });
} catch {
  throw new NotFoundException(`Resource with id ${id} not found`);
}
```

**Step 4: Verify compilation**

```bash
cd platform && npx tsc --noEmit
```

**Step 5: Commit**

```bash
git add platform/src/auth/ platform/src/users/ platform/src/alert-notifications/
git commit -m "fix(platform): replace generic errors with proper NestJS exceptions"
```

---

### Task 1.6: Fix webhook/email resolvers — add tenant isolation

**Files:**
- Modify: `platform/src/alert-notifications/alert-notifications.resolver.ts`

**Context:** Webhook and email template operations have no tenant filtering. Any authenticated user can access any tenant's webhooks.

**Step 1: Read the resolver**

Read `platform/src/alert-notifications/alert-notifications.resolver.ts`.

**Step 2: Add tenant-scoped filtering**

For each query, add tenant filtering through the operation's tenant:
- Webhooks are linked to operations → verify the operation belongs to the user's tenant before returning
- Add `@UseGuards(JwtAuthGuard)` if missing at class level
- Add tenant validation in each method

**Step 3: Verify compilation**

```bash
cd platform && npx tsc --noEmit
```

**Step 4: Commit**

```bash
git add platform/src/alert-notifications/
git commit -m "fix(platform): add tenant isolation to webhook and email resolvers"
```

---

### Task 1.7: Fix frontend auth — implement token refresh

**Files:**
- Modify: `web/app/admin/context/AuthContext.tsx`
- Modify: `web/app/lib/apollo-client.ts`

**Step 1: Read both files**

Read `AuthContext.tsx` and `apollo-client.ts`.

**Step 2: Add refresh token logic to Apollo client**

Add an Apollo Link that:
1. Detects 401/UNAUTHENTICATED errors
2. Calls the refresh mutation with the stored refresh token
3. Retries the failed request with the new access token
4. If refresh fails, redirects to login

**Step 3: Fix WebSocket URL**

In `apollo-client.ts`, fix the WebSocket URL (currently points to `/socket.io/` which is wrong for GraphQL subscriptions). Check how the platform exposes subscriptions and use the correct path.

**Step 4: Add error link for global error handling**

```typescript
import { onError } from '@apollo/client/link/error';

const errorLink = onError(({ graphQLErrors, networkError }) => {
  if (graphQLErrors) {
    for (const err of graphQLErrors) {
      if (err.extensions?.code === 'UNAUTHENTICATED') {
        // Trigger refresh or redirect to login
      }
    }
  }
});
```

**Step 5: Verify the web app compiles**

```bash
cd web && npm run build
```

**Step 6: Commit**

```bash
git add web/app/admin/context/ web/app/lib/
git commit -m "fix(web): implement token refresh and error handling in Apollo client"
```

---

## Phase 2: Admin (super_admin)

### Task 2.1: Audit and fix admin GraphQL schema alignment

**Files:**
- Read: `platform/src/schema.gql` (admin queries/mutations section)
- Read: `platform/src/admin/admin.resolver.ts`
- Read: `platform/src/admin/admin.service.ts`
- Read: `web/app/admin/graphql/queries.ts`

**Step 1: Map schema ↔ resolver ↔ frontend queries**

Create a mapping of:
- Every admin query/mutation in schema.gql
- Whether it has a resolver implementation
- Whether the frontend calls it
- Whether field selections match

**Step 2: Fix mismatches**

For each mismatch:
- If schema defines it but resolver doesn't implement → implement or remove from schema
- If frontend queries fields not in schema → add to schema or remove from query
- If resolver returns data frontend doesn't use → leave as-is (no harm)

**Step 3: Specifically fix tenants page**

The tenants page displays `tenant.slug` and `tenant.document` but the `GET_TENANTS` query doesn't request these fields. Either:
- Add `slug` and `document` to the query (if they exist in schema)
- Or remove them from the UI (if they don't exist)

**Step 4: Verify compilation (both platform and web)**

```bash
cd platform && npx tsc --noEmit
cd web && npm run build
```

**Step 5: Commit**

```bash
git add platform/src/ web/app/
git commit -m "fix(platform+web): align admin GraphQL schema with resolvers and frontend"
```

---

### Task 2.2: Fix admin dashboard page — replace hardcoded stats

**Files:**
- Modify: `web/app/admin/page.tsx`
- Possibly modify: `platform/src/admin/admin.resolver.ts`

**Step 1: Check if admin stats query exists in schema**

Read schema.gql for any admin stats/dashboard queries.

**Step 2: If stats query exists — use it**

Replace hardcoded numbers with `useQuery` call to fetch real counts.

**Step 3: If stats query doesn't exist — create it**

Add to admin resolver:
```graphql
type AdminStats {
  totalTenants: Int!
  totalUsers: Int!
  totalOperations: Int!
  totalVehicles: Int!
  totalDevices: Int!
}

type Query {
  adminStats: AdminStats!
}
```

Implement in admin.service.ts using COUNT queries.

**Step 4: Remove hardcoded recent activity**

Replace fake activity with either:
- Real recent activity query (if exists)
- Or remove the section entirely and add a TODO comment for Phase 6

**Step 5: Commit**

```bash
git add platform/src/ web/app/admin/
git commit -m "fix(platform+web): replace hardcoded admin stats with real data"
```

---

### Task 2.3: Fix broken navigation links and remove non-existent routes

**Files:**
- Modify: `web/app/admin/components/AdminHeader.tsx` (lines 123, 134 — links to non-existent /settings, /permissions)
- Modify: `web/app/admin/tenants/page.tsx` (edit link)
- Modify: `web/app/admin/users/page.tsx` (edit link, incomplete invite modal)
- Modify: `web/app/admin/operations/page.tsx` (edit link)
- Modify: `web/app/admin/vehicles/page.tsx` (edit link)
- Modify: `web/app/admin/devices/page.tsx` (edit link)

**Step 1: Read all files to identify broken links**

**Step 2: For each broken link, decide:**

- **Edit pages** (`/admin/tenants/[id]/edit`, etc.) — replace with inline edit modal or remove the link and add edit functionality as a modal in the list page
- **Settings/Permissions pages** — remove links from header (these features aren't implemented)

**Step 3: Implement inline edit modals where feasible**

For each entity (tenants, users, operations, vehicles, devices):
- Add an edit modal component that opens when clicking the edit button
- Pre-populate the form with current data
- Call the update mutation on submit
- Refresh the list on success

If this is too much for one task, implement modals only for tenants and users (most critical for admin flow), and create the others in their respective phases.

**Step 4: Fix incomplete invite modal in users page**

Replace the placeholder text with a working invite form or remove the button if the backend invite flow isn't ready.

**Step 5: Commit**

```bash
git add web/app/admin/
git commit -m "fix(web): fix broken navigation links and add edit modals for admin pages"
```

---

## Phase 3: Operations & Devices

### Task 3.1: Fix operations page — schema alignment and CRUD

**Files:**
- Read: `platform/src/schema.gql` (operations queries/mutations)
- Read: `platform/src/operations/operations.resolver.ts`
- Modify: `web/app/admin/operations/page.tsx`
- Modify: `web/app/admin/graphql/queries.ts` (GET_OPERATIONS query)

**Step 1: Audit operations resolver**

Check all CRUD operations work: create, read, update, soft-delete.

**Step 2: Fix frontend query**

Operations page displays `operation.tenant?.name` but the query doesn't include tenant data. Add `tenant { name }` to the query, or remove it from the display if tenant info isn't relevant for tenant-scoped users.

**Step 3: Fix operations creation form**

Read `web/app/admin/operations/new/page.tsx`. Ensure:
- Form fields match the CreateOperationInput in schema
- Mutation is called correctly
- Success redirects to operations list
- Errors are displayed

**Step 4: Test CRUD flow**

1. Create an operation
2. Verify it appears in the list
3. Edit it (if modal implemented in Task 2.3)
4. Soft-delete it
5. Verify it's hidden from the list

**Step 5: Commit**

```bash
git add platform/src/ web/app/
git commit -m "fix(platform+web): fix operations CRUD and schema alignment"
```

---

### Task 3.2: Fix devices page — schema alignment and status

**Files:**
- Read: `platform/src/schema.gql` (device queries)
- Read: `platform/src/devices/devices.resolver.ts`
- Modify: `web/app/admin/devices/page.tsx`
- Modify: `web/app/admin/graphql/queries.ts` (GET_DEVICES query)

**Step 1: Fix query field mismatches**

Devices page displays `device.model`, `device.manufacturer`, `device.lastConnection` but GET_DEVICES query doesn't request these. Either:
- Add fields to query (if they exist in schema/entity)
- Remove from UI (if they don't exist)

**Step 2: Fix device status display**

Device status should show online/offline based on real connection data, not a static field. Check if there's a computed `isOnline` field or if it needs to be derived from `lastSeen` timestamp.

**Step 3: Implement device approval flow**

The ingestor auto-registers devices with `registrationStatus: 'pending'`. The UI should:
- Show pending devices prominently (badge/filter)
- Allow approving a device (changing status to 'active')
- Allow linking a device to a vehicle during approval

Check if the mutation exists in schema. If not, add it.

**Step 4: Commit**

```bash
git add platform/src/ web/app/
git commit -m "fix(platform+web): fix devices page and implement approval flow"
```

---

## Phase 4: Vehicles & Map

### Task 4.1: Fix vehicles page — CRUD and schema alignment

**Files:**
- Read: `platform/src/schema.gql` (vehicle queries/mutations)
- Read: platform vehicle resolver and service
- Modify: `web/app/admin/vehicles/page.tsx`
- Modify: `web/app/admin/graphql/queries.ts` (GET_VEHICLES query)

**Step 1: Audit vehicle resolver**

Check CRUD operations, pagination, filtering by operation.

**Step 2: Fix frontend query and display**

Ensure all displayed fields are queried. Fix any type mismatches.

**Step 3: Fix vehicle creation form**

Read `web/app/admin/vehicles/new/page.tsx`. Ensure:
- Can select operation
- Can optionally link a device
- Form fields match CreateVehicleInput

**Step 4: Commit**

```bash
git add platform/src/ web/app/
git commit -m "fix(platform+web): fix vehicles CRUD and schema alignment"
```

---

### Task 4.2: Fix real-time map with telemetry data

**Files:**
- Read: `platform/src/schema.gql` (telemetry queries)
- Read: platform telemetry resolver and service
- Modify: `web/app/dashboard/page.tsx`
- Read: map-related components in `web/app/`

**Step 1: Audit telemetry queries**

Check if there's a query to get latest position per vehicle. If not, create one:
```graphql
type VehiclePosition {
  vehicleId: Int!
  vehicle: Vehicle!
  latitude: Float!
  longitude: Float!
  speed: Float
  ignition: Boolean
  timestamp: DateTime!
}

type Query {
  vehiclePositions(operationId: Int!): [VehiclePosition!]!
}
```

**Step 2: Fix dashboard map component**

Replace mock vehicles with real data from the telemetry query. The map should:
- Show markers at real GPS positions
- Update periodically (polling or subscription)
- Show vehicle info in popup (plate, speed, last update)

**Step 3: Implement operation selector in dashboard**

Replace hardcoded `operationId = '1'` with a selector component that:
- Fetches user's operations
- Stores selected operation in state
- Filters map data by selected operation

**Step 4: Commit**

```bash
git add platform/src/ web/app/
git commit -m "fix(platform+web): implement real-time map with telemetry data"
```

---

## Phase 5: Alerts & Geofences

### Task 5.1: Fix alerts page — remove mocks, connect to real data

**Files:**
- Read: `platform/src/schema.gql` (alert queries/mutations)
- Read: platform alert-engine resolver and service
- Modify: `web/app/alerts/page.tsx`
- Modify: `web/app/settings/alerts/page.tsx`

**Step 1: Audit alert-related resolvers**

Check AlertRule CRUD and AlertEvent queries work correctly.

**Step 2: Fix alerts page**

- Remove MOCK_OPERATIONS
- Fetch real operations from API
- Fetch real alert events from API
- Display with proper filtering (by operation, severity, date range)

**Step 3: Fix alert settings/creation page**

Ensure alert rule creation works with real data:
- Select operation
- Select alert type (speed, offline, geofence, fuel, temperature)
- Configure thresholds
- Save via mutation

**Step 4: Commit**

```bash
git add platform/src/ web/app/
git commit -m "fix(platform+web): fix alerts pages with real data"
```

---

### Task 5.2: Fix geofences page — remove mocks, fix map drawing

**Files:**
- Read: `platform/src/schema.gql` (geofence queries/mutations)
- Read: platform geofences resolver and service
- Modify: `web/app/geofences/page.tsx`

**Step 1: Audit geofence resolver**

Check CRUD operations. Ensure PostGIS geography types are handled correctly.

**Step 2: Fix geofences page**

- Remove MOCK_OPERATIONS
- Fetch real operations and geofences from API
- Display geofences on map (polygons/circles)
- Fix drawing tools (create new geofence by drawing on map)

**Step 3: Test geofence CRUD**

1. Draw a geofence on map
2. Save it
3. Verify it appears in the list and on the map
4. Edit it
5. Delete it

**Step 4: Commit**

```bash
git add platform/src/ web/app/
git commit -m "fix(platform+web): fix geofences page with real data and map drawing"
```

---

## Phase 6: Dashboard & Documentation

### Task 6.1: Fix dashboard KPIs and charts

**Files:**
- Read: `platform/src/dashboard/dashboard.service.ts`
- Read: `platform/src/schema.gql` (dashboard queries)
- Modify: `web/app/dashboard/` pages

**Step 1: Audit dashboard service**

Check what KPIs are implemented. Fix any hardcoded `0` values (e.g., geofence counts).

**Step 2: Fix dashboard frontend**

- KPI cards should show real counts (total vehicles, online, offline, alerts)
- Charts should use real telemetry aggregations
- Fix any TODO comments in the dashboard

**Step 3: Fix monitoring page**

Read `web/app/dashboard/monitoring/page.tsx`. Ensure it shows real data.

**Step 4: Fix CSV export**

Test the export functionality. Ensure it generates a valid CSV with real data.

**Step 5: Commit**

```bash
git add platform/src/ web/app/
git commit -m "fix(platform+web): fix dashboard KPIs and charts with real data"
```

---

### Task 6.2: Write operational guide

**Files:**
- Create: `docs/OPERATION_GUIDE.md`

**Step 1: Write the guide covering the full user flow**

Structure:
1. **Getting Started** — prerequisites, accessing the platform
2. **Super Admin: Creating a Tenant** — step-by-step with screenshots descriptions
3. **Super Admin: Creating Users** — creating owner, admin, operator, viewer
4. **Owner: Managing Operations** — creating and configuring operations
5. **Owner: Managing Devices** — approving pending devices, linking to vehicles
6. **Owner: Managing Vehicles** — creating vehicles, assigning to operations
7. **Monitoring: Using the Map** — real-time tracking, vehicle popups
8. **Alerts: Configuring Alert Rules** — types of alerts, thresholds, notification setup
9. **Geofences: Creating Geographic Zones** — drawing on map, entry/exit alerts
10. **Dashboard: Viewing KPIs** — understanding metrics, using filters, exporting data
11. **User Roles & Permissions** — what each role can see and do

**Step 2: Commit**

```bash
git add docs/OPERATION_GUIDE.md
git commit -m "docs: add platform operational guide"
```

---

### Task 6.3: Final review and cleanup

**Step 1: Run full TypeScript compilation on both projects**

```bash
cd platform && npx tsc --noEmit
cd web && npm run build
```

**Step 2: Search for remaining mock data**

```bash
grep -rn "MOCK_\|mock_\|hardcoded\|TODO\|FIXME\|placeholder\|fake\|dummy" platform/src/ web/app/ --include="*.ts" --include="*.tsx"
```

**Step 3: Fix any remaining issues found**

**Step 4: Final commit**

```bash
git add -A
git commit -m "chore: final cleanup after platform and web audit"
```

---

## Execution Notes

- **Run platform locally:** `cd platform && npm run start:dev`
- **Run web locally:** `cd web && npm run dev`
- **Database:** VPS PostgreSQL (configure DB_HOST in .env to point to VPS IP)
- **Test each phase** by exercising the full user flow in the browser before moving to the next phase
- **Commit after each task** — small, focused commits
- **If a resolver/query doesn't exist** and is needed, create it in the platform first, regenerate schema if needed, then update the frontend
- **GraphQL schema regeneration:** After modifying resolvers, restart the platform to regenerate `schema.gql`, then update frontend queries to match
