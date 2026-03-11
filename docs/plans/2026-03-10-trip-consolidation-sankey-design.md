# Trip Consolidation & Sankey Chart — Design Document

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Consolidate truck trip history from telemetry cycle data and provide an origin-destination Sankey visualization for mining operations.

**Architecture:** Hybrid approach — SQL on-the-fly for trip listing, cached aggregation table for Sankey chart. Auto-registration of geofences from telemetry with admin approval workflow.

**Tech Stack:** PostgreSQL (window functions, CTEs), NestJS/TypeORM (platform), Next.js/React (web), d3-sankey (layout engine), SVG (rendering).

---

## 1. Data Model

### 1.1 New table: `operation_geofences`

Stores geofence registry per operation, auto-created from telemetry data.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | serial | PK | |
| operation_id | integer | FK → operations.id, NOT NULL | Owning operation |
| device_geofence_id | integer | NOT NULL | ID reported by device (1, 2, 3...) |
| name | varchar(200) | nullable | User-assigned name |
| type | varchar(100) | nullable | "Carga", "Descarga", or custom type |
| status | enum | NOT NULL, default 'pending' | pending / active / inactive |
| created_at | timestamptz | server default now() | |
| updated_at | timestamptz | server default now() | |

**Constraints:**
- `UNIQUE(operation_id, device_geofence_id)` — same device geofence ID cannot duplicate within an operation

**Behavior:**
- Auto-created with `status=pending` when a new `geofence_id > 0` appears in telemetry for a given operation
- User configures `name` and `type` in admin, which changes status to `active`
- The `type` field is free text with autocomplete based on types already used in that operation
- Seed values for autocomplete: "Carga", "Descarga"

### 1.2 New table: `trip_aggregations`

Cached aggregation data for the Sankey chart, computed from telemetry.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | serial | PK | |
| operation_id | integer | NOT NULL | |
| origin_geofence_id | integer | NOT NULL | device_geofence_id of origin |
| destination_geofence_id | integer | NOT NULL | device_geofence_id of destination |
| trip_count | integer | NOT NULL | Number of trips on this route |
| avg_travel_time_secs | integer | | Average travel time |
| period_start | timestamptz | NOT NULL | Start of aggregation period |
| period_end | timestamptz | NOT NULL | End of aggregation period |
| computed_at | timestamptz | NOT NULL | When this row was computed |

**Constraints:**
- `UNIQUE(operation_id, origin_geofence_id, destination_geofence_id, period_start, period_end)`

**Behavior:**
- Recomputed when requested and `computed_at` is older than TTL (configurable, default 5 min)
- Only includes trips where both origin and destination geofences have `status = active`
- Prepared for future period comparison (query two ranges, return side-by-side)

## 2. Trip Reconstruction Logic

### 2.1 Geofence transition detection

SQL with window functions detects when a vehicle moves between geofences:

```sql
WITH ordered AS (
  SELECT
    t.device_id,
    d.vehicle_id,
    t.geofence_id,
    t.recorded_at,
    t.cycle_start_at,
    t.cycle_end_at,
    t.queue_time_secs,
    t.loading_time_secs,
    LAG(t.geofence_id) OVER w AS prev_geofence_id
  FROM telemetry t
  JOIN devices d ON d.id = t.device_id
  WHERE t.geofence_id IS NOT NULL
    AND t.recorded_at BETWEEN :start AND :end
    AND d.vehicle_id IS NOT NULL
  WINDOW w AS (PARTITION BY t.device_id ORDER BY t.recorded_at)
)
SELECT * FROM ordered
WHERE geofence_id != COALESCE(prev_geofence_id, -1)
```

### 2.2 Cycle definition

A complete trip cycle:

```
Descarga (unload) → transit empty → Carga (load) → transit full → Descarga (unload)
```

- Trip **starts** when truck leaves a discharge geofence
- Trip **ends** when truck arrives at the next discharge geofence
- `geofence_id = 0` means in transit (empty or loaded, inferred from previous geofence type)

### 2.3 Consolidated trip shape

```typescript
interface Trip {
  vehicleId: number;
  vehiclePlate: string;
  originGeofenceId: number;       // device_geofence_id of load point
  originName: string | null;      // null if pending
  originType: string | null;
  destinationGeofenceId: number;  // device_geofence_id of unload point
  destinationName: string | null;
  destinationType: string | null;
  loadStartAt: Date;              // entry into load geofence
  loadEndAt: Date | null;         // exit from load geofence
  unloadStartAt: Date | null;     // entry into unload geofence
  unloadEndAt: Date | null;       // exit from unload geofence
  queueTimeSecs: number | null;   // from telemetry
  loadingTimeSecs: number | null; // from telemetry
  travelTimeSecs: number | null;  // calculated: load exit → unload entry
  totalCycleTimeSecs: number | null; // calculated: start to end
  status: 'complete' | 'in_progress';
}
```

### 2.4 Defensive rules

- `geofence_id = 0` → ignored as waypoint, used only as transition separator
- Geofence with `status != active` → trip counted in `unclassifiedCount`, excluded from Sankey
- `cycle_start_at` or `cycle_end_at` null → fallback to `recorded_at`
- Unpaired transitions (load without subsequent unload) → `status: 'in_progress'`
- Out-of-order timestamps → order by `recorded_at` before processing
- Duplicate consecutive geofence entries → deduplicated (keep first)
- `geofence_id = 0` between identical geofences → ignored (not a real transition)

## 3. Auto-registration of Geofences

### 3.1 Ingestor side

During `DatabaseWriter.flush()`, after persisting telemetry:

1. For each `geofence_id > 0` in the batch:
   - Resolve operation via `device → vehicle → operation` (extend device cache)
   - Check in-memory cache `_geofence_registry_cache: dict[tuple[int, int], bool]`
   - If not cached → `INSERT INTO operation_geofences ... ON CONFLICT DO NOTHING`
   - Add to cache

2. Devices without an assigned vehicle (no operation) → log warning, skip auto-registration

### 3.2 Cache structure in writer

```python
_geofence_registry_cache: dict[tuple[int, int], bool]  # (operation_id, device_geofence_id) → exists
```

Populated on first lookup, never invalidated (new geofences only appear, never disappear from device).

## 4. GraphQL API

### 4.1 Operation Geofences (Admin)

```graphql
type OperationGeofence {
  id: ID!
  operationId: ID!
  deviceGeofenceId: Int!
  name: String
  type: String
  status: OperationGeofenceStatus!
  createdAt: DateTime!
  updatedAt: DateTime!
}

enum OperationGeofenceStatus { PENDING, ACTIVE, INACTIVE }

type Query {
  operationGeofences(operationId: ID!): [OperationGeofence!]!
  geofenceTypes(operationId: ID!): [String!]!
}

type Mutation {
  updateOperationGeofence(id: ID!, input: UpdateOperationGeofenceInput!): OperationGeofence!
}

input UpdateOperationGeofenceInput {
  name: String
  type: String
  status: OperationGeofenceStatus
}
```

### 4.2 Trips (Dashboard)

```graphql
type Trip {
  id: String!
  vehicleId: ID!
  vehiclePlate: String!
  originGeofenceId: Int!
  originName: String
  originType: String
  destinationGeofenceId: Int!
  destinationName: String
  destinationType: String
  loadStartAt: DateTime!
  loadEndAt: DateTime
  unloadStartAt: DateTime
  unloadEndAt: DateTime
  queueTimeSecs: Int
  loadingTimeSecs: Int
  travelTimeSecs: Int
  totalCycleTimeSecs: Int
  status: TripStatus!
}

enum TripStatus { COMPLETE, IN_PROGRESS }

type TripConnection {
  items: [Trip!]!
  total: Int!
  unclassifiedCount: Int!
}

input TripsFilterInput {
  operationId: ID!
  startDate: DateTime!
  endDate: DateTime!
  vehicleId: ID
  limit: Int
  offset: Int
}

type Query {
  trips(input: TripsFilterInput!): TripConnection!
}
```

### 4.3 Sankey (Dashboard, cached)

```graphql
type SankeyFlow {
  originGeofenceId: Int!
  originName: String!
  destinationGeofenceId: Int!
  destinationName: String!
  tripCount: Int!
  avgTravelTimeSecs: Int!
}

type SankeyData {
  flows: [SankeyFlow!]!
  computedAt: DateTime!
  unclassifiedCount: Int!
}

type Query {
  tripsSankey(input: TripsFilterInput!): SankeyData!
}
```

### 4.4 Scoping

- All queries validate tenant via `TenantContext`
- `operationId` is required and checked against user's tenant
- Super admin can access any operation

## 5. Frontend

### 5.1 Admin: Geofence Management

**Route:** `/admin/operations/[id]/geofences`

Accessible from operation detail page. Follows existing admin page patterns (responsive table, status badges, action dropdowns).

| Column | Content |
|--------|---------|
| ID Device | `device_geofence_id` |
| Name | User-assigned name or "—" if pending |
| Type | "Carga", "Descarga", or custom |
| Status | Badge: yellow (pending), green (active), gray (inactive) |
| Actions | Configure / Edit → inline modal |

**Edit modal:**
- Input "Nome" (text, required)
- Input "Tipo" (autocomplete with existing types from operation, required)
- Save button → calls `updateOperationGeofence` mutation

**Top banner:** "X geofences pendentes de configuração" when pending count > 0.

### 5.2 Dashboard: Trips Page

**Route:** `/dashboard/trips`

New sidebar entry: "Viagens".

**Layout:**
1. **Filter bar** (top): operation selector, date range picker, vehicle selector (optional)
2. **Sankey chart** (main section)
3. **Trip table** (below Sankey)
4. **Unclassified counter**: "X viagens não classificadas (geofences pendentes)"

### 5.3 Sankey Component

- **Layout engine:** `d3-sankey` (~5KB, layout computation only)
- **Rendering:** Custom SVG (not a charting library component)
- **Left column:** Origin nodes (load points)
- **Right column:** Destination nodes (unload points)
- **Links:** Thickness proportional to `tripCount`
- **Tooltips:** "Carga A → Descarga B: 42 viagens (avg 25min)"
- **Node labels:** Name + total trips
- **Responsive:** `ResizeObserver` to adapt to container
- **Accessibility:**
  - Complementary data table below chart (same data in tabular format)
  - ARIA labels on nodes and links
  - Keyboard-focusable tooltips
  - Screen reader alternative text

### 5.4 New dependency

- `d3-sankey` + `@types/d3-sankey` (web/package.json)

## 6. Scope Boundaries

### In scope
- `operation_geofences` table + auto-registration in ingestor
- Admin page for geofence management with autocomplete types
- Trip reconstruction via SQL on-the-fly
- `trip_aggregations` cache table for Sankey
- GraphQL API (queries + mutations)
- Dashboard trips page with Sankey chart + trip table
- Defensive rules for incomplete/invalid data
- Accessibility (labels, keyboard, complementary table)

### Out of scope (future)
- Period comparison in Sankey (structure prepared, not implemented)
- Trip-based alerts
- Original `geofences` table (unaffected, separate concern)
- Export to CSV/PDF
- Real-time trip tracking via WebSocket
