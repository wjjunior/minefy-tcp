# Platform & Web Audit — Design Document

**Date:** 2026-03-09
**Goal:** Full audit and fix of platform (NestJS) and web (Next.js) applications — fix bugs, inconsistencies, unfinished features, remove mock data, and generate operational documentation.

## Context

- The `platform` and `web` apps were AI-generated to consume data from the `ingestor`
- Multiple bugs, inconsistencies, and unfinished features exist
- Mock data was inserted via migrations (already executed) and hardcoded in code
- The ingestor is running on a VPS with real data flowing into PostgreSQL

## Approach: Hybrid (Structural + Flow-based)

Fix auth & multi-tenancy first (structural/cross-cutting), then audit and fix each user flow end-to-end (backend + frontend + visual).

## Phases

### Phase 0: Mock Data Cleanup

1. Identify mock data in migrations (TypeORM) and seeds
2. Identify hardcoded data in resolvers, services, and frontend components
3. Create cleanup migration to delete mock data from DB, preserving:
   - Table structure (schema intact)
   - Real ingestor data (telemetry, devices, connection_logs)
   - `create-admin.js` script
   - Structural seeds (roles, enums, etc.)
4. Remove mock code — replace with real API calls

**Success criteria:** No fake data in code or DB. App works only with real data.

### Phase 1: Auth & Multi-tenancy

**Backend:**
- JWT guard, refresh token flow, logout
- TenantMiddleware — correct tenant_id extraction from JWT
- RLS — queries filter by tenant correctly
- RBAC decorators (@Roles) on all resolvers

**Frontend:**
- Login screen with error handling
- Token storage (access + refresh) and auto-refresh
- Redirect to login when unauthenticated
- Global user/tenant context

**Success criteria:** Login works, tokens refresh, tenant isolation enforced.

### Phase 2: Admin (super_admin)

**Backend:**
- CRUD Tenants
- CRUD Users (create owner/admin for a tenant)
- Contract listing

**Frontend:**
- Admin panel with tenant listing
- Tenant creation form
- User creation form with role selection
- User listing by tenant

**Success criteria:** super_admin can log in, create tenant, create owner. Owner logs in and sees only their tenant's data.

### Phase 3: Operations & Devices

**Backend:**
- CRUD Operations (per tenant)
- Device listing with real status (online/offline from connection_logs)
- Device ↔ Vehicle ↔ Operation linking
- Pending device approval (auto-registered by ingestor)

**Frontend:**
- Operations page with full CRUD
- Devices page with real-time status
- Pending device approval flow
- Device linking to vehicle/operation via UI

**Success criteria:** Owner creates operation, approves pending device, links to vehicle.

### Phase 4: Vehicles & Map

**Backend:**
- CRUD Vehicles (per operation)
- Latest position query per vehicle (from telemetry)
- Trail history query

**Frontend:**
- Vehicles page with CRUD
- Leaflet map showing real vehicle positions from ingestor telemetry
- Marker popup with vehicle data (speed, ignition, last update)
- Trail history (polyline on map)

**Success criteria:** Vehicle visible on map with real position from ingestor.

### Phase 5: Alerts & Geofences

**Backend:**
- CRUD AlertRules (speed, geofence_entry/exit, offline, fuel, temperature)
- Rule evaluation with real telemetry data
- CRUD Geofences (circular/polygon with PostGIS)
- Entry/exit detection
- AlertEvents — triggered alert records
- Notifications (email + webhook)

**Frontend:**
- Alert rules creation page
- Alert events listing with filters (severity, type, date)
- Geofences page with map drawing (circle/polygon)
- Geofence listing with edit/delete
- Visual alert indicators

**Success criteria:** Alert rules trigger on real telemetry, geofences detect entry/exit.

### Phase 6: Dashboard & Documentation

**Backend:**
- KPI queries: total vehicles, online/offline, active alerts, km driven
- Aggregations by period (day/week/month)
- CSV export

**Frontend:**
- Dashboard with KPI cards consuming real data
- Charts (Recharts) with real telemetry data
- CSV export functional

**Documentation:**
- Operational guide (`docs/OPERATION_GUIDE.md`) covering:
  1. Create tenant and owner (super_admin)
  2. Create operations (owner)
  3. Approve devices and link to vehicles
  4. Configure geofences and alerts
  5. Monitor via dashboard and map

**Success criteria:** Full platform functional end-to-end with real data, no mocks, with operational documentation.

## Per-Phase Audit Pattern

Each phase follows:
1. Audit GraphQL schema (queries/mutations involved)
2. Audit resolvers + services in platform
3. Audit pages/components in web
4. Fix bugs + align frontend ↔ backend
5. Test flow end-to-end

## What Is Preserved

- `create-admin.js` script
- Structural seeds (if any)
- All ingestor data
- Table schema / migrations that create structure

## What Is Removed

- Mock data inserted by migrations
- Hardcoded fake data in code
- Unused/broken components that can't be fixed
