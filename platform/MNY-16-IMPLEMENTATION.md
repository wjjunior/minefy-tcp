# MNY-16 Dashboard Backend - Implementation Summary

## Tasks Completed

### MNY-148: Period and operation filters

**GraphQL API:**
- Query: `dashboardStats(filter: DashboardFilterInput): DashboardStats!`
- `DashboardFilterInput` input:
  - `dataInicio: Date` - Period start date
  - `dataFim: Date` - Period end date
  - `operationIds: [ID!]` - Operation IDs to filter by

**Aggregations (PostgreSQL with GROUP BY):**
- `getVehicleStatsAggregate()` - Vehicle counts by status
- `getDeviceStatsAggregate()` - Device counts by status
- `getTelemetryStats()` - Telemetry statistics (avg, max, sum)
- `getAlertStats()` - Alert statistics by severity
- `getGeofenceStats()` - Active geofence counts
- `getKmByDaySeries()` - KM/day time series (GROUP BY DATE)
- `getAlertsByDaySeries()` - Alerts/day time series (GROUP BY DATE)

**GraphQL types created:**
- `DashboardStats` - Main response
- `VehicleStatsAggregate` - Vehicle statistics
- `DeviceStatsAggregate` - Device statistics
- `TelemetryStats` - Telemetry statistics
- `AlertStats` - Alert statistics
- `GeofenceStats` - Geofence statistics
- `ChartSeries` / `ChartDataPoint` - Chart data

### MNY-149: Real-time updates (WebSocket)

**GraphQL Subscription:**
- `dashboardStatsUpdated(operationId: ID!): DashboardStatsUpdatedPayload!`
- Automatically filters by operationId

**Redis PubSub:**
- Channel: `dashboard:stats:updated:${operationId}`
- Broadcast across multiple instances
- Published via `DashboardService.publishStatsUpdate()`

**Periodic updates (30s):**
- `DashboardSchedulerService` - Automatic scheduler
- Interval configurable via `DASHBOARD_SCHEDULER_ENABLED`
- Refreshes all active operations every 30 seconds
- `triggerImmediateUpdate()` method for on-demand updates

### MNY-150: Report export (PDF/CSV/Excel)

**REST API:**
- Endpoint: `GET /api/dashboard/export`
- Format: CSV (`csv-writer` library)
- Query parameters:
  - `format` - Format (currently only 'csv')
  - `dataInicio` - Start date (ISO 8601)
  - `dataFim` - End date (ISO 8601)
  - `operationIds` - Operation IDs (array or comma-separated)

**Exported data:**
- Vehicle KPIs (total, active, maintenance, online/offline)
- Device KPIs (total, pending, active, suspended, online/offline)
- Telemetry (records, speeds, distance, moving hours)
- Alerts (total by severity, resolved, pending)
- Geofences (total active, entries, exits, violations)

## Created/Modified Files

### New Files:
1. `src/dashboard/types/dashboard-stats.types.ts` - GraphQL types for stats
2. `src/dashboard/dashboard-export.controller.ts` - REST controller for export
3. `src/dashboard/dashboard-scheduler.service.ts` - Update scheduler
4. `src/dashboard/types/index.ts` - Centralized exports

### Modified Files:
1. `src/dashboard/dashboard.service.ts` - Added stats, export, and PubSub methods
2. `src/dashboard/dashboard.resolver.ts` - Added query and subscription
3. `src/dashboard/dashboard.module.ts` - Registered new providers and controller
4. `src/dashboard/__tests__/dashboard.resolver.spec.ts` - Updated RedisPubSub mock
5. `src/graphql/graphql.module.ts` - Added ApolloDriver driver

## Installing Dependencies

```bash
npm install csv-writer --save --legacy-peer-deps
```

## Usage

### GraphQL - Query with Filters
```graphql
query GetDashboardStats($filter: DashboardFilterInput) {
  dashboardStats(filter: $filter) {
    vehicles {
      totalVehicles
      activeVehicles
      onlineVehicles
    }
    telemetry {
      totalRecords
      avgSpeed
      totalDistance
    }
    alerts {
      totalAlerts
      criticalCount
      pendingCount
    }
    kmByDay {
      name
      data {
        timestamp
        value
      }
    }
  }
}
```

Variables:
```json
{
  "filter": {
    "dataInicio": "2026-02-01T00:00:00Z",
    "dataFim": "2026-03-01T23:59:59Z",
    "operationIds": [1, 2, 3]
  }
}
```

### GraphQL - Real-Time Subscription
```graphql
subscription OnDashboardStatsUpdated($operationId: ID!) {
  dashboardStatsUpdated(operationId: $operationId) {
    operationId
    stats {
      vehicles { totalVehicles }
      alerts { totalAlerts }
    }
    timestamp
  }
}
```

### REST - CSV Export
```bash
curl -H "Authorization: Bearer $TOKEN" \
  "http://localhost:3000/api/dashboard/export?format=csv&dataInicio=2026-02-01&dataFim=2026-03-01&operationIds=1,2,3"
```

## Configuration

Add to `.env`:
```env
# Dashboard Scheduler
DASHBOARD_SCHEDULER_ENABLED=true

# Redis (already present)
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=
```
