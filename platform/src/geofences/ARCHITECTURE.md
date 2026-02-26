# Geofence Detection Architecture (MNY-90)

## Overview

GeofenceDetectionService implements real-time entry/exit detection for geofences with sub-50ms performance target per telemetry point, even with 20+ concurrent geofences.

## High-Level Flow

```
Telemetry (Redis pub/sub: telemetry:location)
    ↓
GeofenceDetectionService.processTelemetry()
    ↓
Query PostGIS ST_Within (vehicle position vs all geofences)
    ↓
Compare with Redis state (previous geofences)
    ↓
Detect ENTRY (new) / EXIT (removed)
    ↓
Publish events (geofence:entry, geofence:exit)
    ↓
Update Redis state
```

## Architecture Decisions

### 1. In-Memory Geofence Cache
- **Why**: Avoid DB query on every telemetry point
- **How**: Load active geofences into `Map<number, Geofence>` on startup
- **Refresh**: Every 5 minutes via `setInterval`
- **Invalidation**: On `onModuleDestroy()`

### 2. Redis for State & Events
- **Main client**: For GET/SET operations (state tracking)
- **Subscriber client**: For pub/sub (required by ioredis — can't mix commands with subscriptions)
- **State key**: `geofence:{vehicleId}:state` → `{ geofenceIds: number[], lastUpdated: number }`
- **Event channels**: `geofence:entry`, `geofence:exit`
- **TTL**: 24 hours on state (auto-cleanup for idle vehicles)

### 3. PostGIS ST_Within for Accuracy
- **Query**: Uses `ST_Within(point, geometry)` for precise containment checks
- **Coordinates**: SRID 4326 (WGS84 / lat-long)
- **Performance**: Single query per telemetry point (not per geofence)
- **Returns**: Sorted list of geofence IDs for consistent caching

### 4. Transition Detection
```
Old State: {geofenceIds: [1, 2]}
New State: {geofenceIds: [1, 3]}

Entry:   new - old = [3]           → publish geofence:entry for ID 3
Exit:    old - new = [2]           → publish geofence:exit for ID 2
Both in: [1]                       → no events
```

## Configuration Respects

### trigger_on
- **ENTRY**: Publish only on entry transitions
- **EXIT**: Publish only on exit transitions
- **BOTH**: Publish on both (default)

### active_hours
- **Format**: `{ start: "09:00", end: "17:00" }`
- **Logic**: Current time >= start AND current time <= end
- **Overnight**: Handles ranges like 22:00→06:00 correctly

### vehicle_ids
- **Array of numeric IDs**: `[1, 5, 12]`
- **Empty or null**: Applies to all vehicles
- **Check**: Geofence only triggers for matching vehicles

## Performance Optimizations

### Sub-50ms Target
- **Cache**: Geofences loaded once, updated every 5 min
- **Query**: Single PostGIS query per telemetry point, not per geofence
- **State**: Redis key-value lookup (fast)
- **Logging**: Only warn on slow (>50ms) processing
- **Concurrency**: Multiple event publishing done in parallel

### Overlapping Geofences
- Tested and supported
- Vehicle in 3 geofences? Publishes 3 entry events concurrently
- Each event is independent (separate channel, separate payload)

## Testing Strategy

### Unit Tests (geofence-detection.service.spec.ts)
1. **Cache**: Refresh, storage, TTL behavior
2. **PostGIS queries**: ST_Within correctness, vehicle lookup
3. **Triggers**: Respect trigger_on, active_hours, vehicle_ids
4. **State**: Get, clear, update in Redis
5. **Events**: Publish entry/exit with correct payload
6. **Telemetry**: Process full flow (old→new transition)
7. **Overlapping**: Multiple geofences, multiple entries/exits
8. **Error handling**: Invalid telemetry, missing vehicles, slow DB

### Integration Tests (future)
- Real Redis instance
- Real PostgreSQL with PostGIS
- Real telemetry messages
- End-to-end event flow verification

## Data Models

### Telemetry Message Format (from Redis)
```json
{
  "vehicleId": 1,
  "deviceId": "DEV-001",
  "latitude": -15.6543,
  "longitude": -47.8765,
  "timestamp": 1703275200000
}
```

### Vehicle State in Redis
```json
{
  "geofenceIds": [1, 3, 5],
  "lastUpdated": 1703275200000
}
```

### Event Payload (Published)
```json
{
  "geofenceId": 1,
  "vehicleId": 5,
  "deviceId": "DEV-001",
  "position": {
    "latitude": -15.6543,
    "longitude": -47.8765
  },
  "triggeredAt": "2024-12-22T14:00:00Z"
}
```

## Error Handling

- **Invalid telemetry**: Log and skip
- **Missing vehicle**: Log warning, skip geofence check
- **DB errors**: Log and return empty array (safe default)
- **Redis errors**: Log and attempt reconnect with backoff
- **Parsing errors**: Wrapped in try-catch, logged

## Future Enhancements

1. **Batch state updates**: Instead of 1 setex per vehicle, batch multiple vehicles
2. **Event filtering**: Client-side filtering (e.g., "only first entry per hour")
3. **Geofence transitions**: Log all state changes for audit trail
4. **Metrics**: Publish Prometheus metrics (event count, processing time)
5. **Dead letter queue**: For failed event publishes
6. **Webhook callbacks**: External system notifications

## Deployment Checklist

- [ ] Redis configured (host, port, password)
- [ ] PostgreSQL with PostGIS enabled
- [ ] Telemetry channel (`telemetry:location`) active
- [ ] Geofence entity exists with geometry column
- [ ] GeofenceDetectionService added to GeofencesModule
- [ ] Unit tests passing
- [ ] Load tests: 1000 vehicles, 20 geofences
- [ ] Monitor: Query time, publish latency, error rates
