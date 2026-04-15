# Architecture Walkthrough

> A reviewer tour of `minefy-tcp`. Read this first — it points at the files
> that matter, in the order they matter.

This doc is deliberately opinionated: it tells you what to read, in what order,
and why. If you want the feature list, start in the [README](../README.md). If
you want to know **why** something is shaped the way it is, start in
[docs/adr/](./adr/).

## The one-paragraph pitch

`minefy-tcp` ingests real-time GPS and CAN-bus telemetry from GalileoSky tracking
devices over raw TCP, persists it into PostgreSQL + PostGIS, and serves a
multi-tenant GraphQL API to a real-time Next.js dashboard. The system is built
around three load-bearing constraints: devices speak a quirky binary protocol
with per-firmware variations, every byte of data must be scoped to exactly one
tenant, and the ingest path must keep up with bursty fleet traffic without
backpressuring devices off the wire.

## End-to-end request flow

```
┌──────────┐  TCP 9281   ┌───────────────┐  COPY/INSERT  ┌──────────────┐
│ Device   │─────────────▶│  ingestor     │───────────────▶│  Postgres +  │
└──────────┘ binary pkts  │ (Python)      │  bulk async    │  PostGIS     │
                          └───┬───────────┘                └──────┬───────┘
                              │                                    │
                              │ Redis pub/sub                      │ SQL reads
                              ▼                                    ▼
                          ┌─────────────────┐              ┌──────────────┐
                          │  Redis 7        │◀─────────────│  platform    │
                          │  pub/sub + BullMQ│  subscribe  │  (NestJS)    │
                          └─────────────────┘              └──────┬───────┘
                                                                  │ GraphQL +
                                                                  │ WebSocket
                                                                  ▼
                                                          ┌──────────────┐
                                                          │  web         │
                                                          │  (Next.js)   │
                                                          └──────────────┘
```

What actually happens on a single telemetry burst:

1. A GalileoSky device opens a TCP session to the ingestor on port 9281.
2. `ingestor/src/server/tcp_server.py` accepts the connection and spins up a
   per-connection handler that maintains a read buffer and decoder state.
3. `ingestor/src/server/connection.py` reads frames, validates CRC-16 Modbus, and
   extracts complete packets (`0x01` main or `0x08` compressed). Malformed
   headers are dropped byte-by-byte, oversized frames are rejected.
4. `ingestor/src/protocol/packet_parser.py` decodes the packet. For compressed
   packets it **auto-calibrates** per-device tag sizes on first contact (see
   [ADR-0003](./adr/0003-parser-auto-calibration.md)) and then walks the tag
   catalog via `tag_parsers.py`.
5. The parsed records are pushed onto `DatabaseWriter._buffer` in
   `ingestor/src/database/writer.py`. The writer flushes in batches using a
   single bulk `INSERT` through SQLAlchemy Core (no ORM unit of work) — see
   [ADR-0005](./adr/0005-async-batch-writer.md).
6. On successful flush, `ingestor/src/pubsub/publisher.py` fires
   `telemetry:received` to Redis, guarded by a circuit breaker so Redis outages
   never block the ingest path.
7. `platform/src/websocket/` subscribes to Redis and pushes realtime updates to
   connected web clients over WebSocket.
8. The Next.js dashboard renders live markers on a Leaflet map and feeds
   historical queries back through the GraphQL API at `/graphql`.

Every step in that flow is scoped by tenant. The ingestor writes `tenant_id`
alongside every row; the platform reads `tenantId` from the JWT at the edge and
stores it in an `AsyncLocalStorage` that every downstream resolver and
repository reads from (see [ADR-0002](./adr/0002-multi-tenancy-via-asynclocalstorage.md)).

## What to read first, in order

If you have ~15 minutes, read these files:

1. **`ingestor/src/protocol/packet_parser.py`** — the heart of the system.
   Shows the auto-calibration logic, the defensive parsing patterns (garbage
   IMEI rejection, dateTime bounds, int32 guards), and the care that went into
   making a hardened binary decoder. Pair with `docs/galileosky-protocol.md` if
   you want spec context.
2. **`ingestor/src/database/writer.py`** — the batch writer. Shows how we get
   throughput without giving up data safety: buffering, flush triggers, failure
   re-buffering, and (in the hardening pass) bounded buffer + async-lock-protected
   caches.
3. **`platform/src/common/tenant/tenant.context.ts`** and
   **`platform/src/common/tenant/tenant.interceptor.ts`** — multi-tenancy
   enforcement. `AsyncLocalStorage` is the whole story. Any resolver below this
   reads tenant via `TenantContext.getTenantId()`, never via a parameter.
4. **`platform/src/graphql/dataloader.service.ts`** — how we avoid N+1 on
   GraphQL composite queries. Per-request DataLoaders scoped inside the tenant
   context, cleared at request end.
5. **`web/app/lib/apollo-client.ts`** — request-queued JWT refresh. If an access
   token expires mid-request, the client serialises concurrent refresh attempts
   so you never see a refresh stampede.

If you have another 15 minutes, continue with:

- `platform/src/alert-engine/` — Bull-backed rule evaluator with cooldown and
  channel fanout
- `platform/src/dashboard/dashboard.service.ts` — the only place we drop to raw
  SQL (for cross-table aggregations); tenant binding is explicit here
- `web/app/components/map/OptimizedGeofenceLayer.tsx` — viewport-culling Leaflet
  layer that can render 500+ geofences without dropping frames
- `ingestor/tests/test_parser_*.py` — the parser test suite, organised by
  defensive scenario (one test file per class of bug caught in production)

## File map — where things live

### `ingestor/` (Python)

| Path | Purpose |
|---|---|
| `src/main.py` | Entry point, signal handling, graceful shutdown |
| `src/config.py` | Env-driven configuration |
| `src/server/tcp_server.py` | Asyncio TCP listener, connection lifecycle |
| `src/server/connection.py` | Per-connection frame reader + CRC check |
| `src/protocol/packet_parser.py` | Packet decoder (main + compressed) |
| `src/protocol/tags.py`, `ext_tags.py` | Standard + extended tag registry |
| `src/protocol/tag_parsers.py` | Per-tag decoding functions |
| `src/database/engine.py` | Async SQLAlchemy engine + pool |
| `src/database/models.py` | Declarative models (multi-tenant schema) |
| `src/database/writer.py` | Batch writer with bulk inserts |
| `src/pubsub/publisher.py` | Redis publisher with circuit breaker |
| `src/state/device_state.py` | In-memory device connection state |
| `src/utils/logging.py` | Structured JSON logging + DB handler |
| `alembic/versions/` | Schema migrations |

### `platform/` (NestJS)

| Path | Purpose |
|---|---|
| `src/main.ts` | Bootstrap, global filters, Helmet, CORS |
| `src/app.module.ts` | Root module wiring |
| `src/auth/` | JWT strategy, refresh rotation, password hashing |
| `src/common/tenant/` | `TenantContext`, `TenantInterceptor` |
| `src/common/rbac/` | `RolesGuard`, `OperationGuard`, permissions matrix |
| `src/graphql/` | Apollo config, DataLoaders, complexity + error-metric plugins |
| `src/entities/` | Shared TypeORM entities (one per domain object) |
| `src/devices/` | Device CRUD + lifecycle resolvers |
| `src/telemetry/` | Telemetry queries, time-window aggregates |
| `src/geofences/` | Geofence CRUD + point-in-polygon detection service |
| `src/alert-rules/` | Alert rule CRUD |
| `src/alert-engine/` | Rule evaluator, Bull queues, cooldown state |
| `src/alert-events/`, `alert-notifications/` | Event dispatching + delivery |
| `src/dashboard/` | Aggregated KPIs (raw SQL, explicit tenant binding) |
| `src/trips/` | Trip detection and replay |
| `src/websocket/` | Gateway for realtime telemetry push |
| `src/admin/` | Super-admin cross-tenant operations |
| `src/migrations/` | TypeORM migrations |

### `web/` (Next.js)

| Path | Purpose |
|---|---|
| `app/` | App Router pages — dashboard, admin, alerts, geofences, settings |
| `app/lib/apollo-client.ts` | Apollo + request-queued refresh |
| `app/components/map/` | Leaflet layers (vehicles, geofences, drawing) |
| `app/components/dashboard/` | Charts, KPIs, telemetry widgets |
| `app/auth/context/AuthContext.tsx` | Client-side auth provider |
| `src/generated/` | GraphQL codegen output (typed operations) |
| `cypress/e2e/` | E2E suite (geofences, dashboard, users, perf) |
| `codegen.ts` | GraphQL code generator config |

## Hot spots — where the interesting bugs live

- **Compressed packet parsing**: `ingestor/src/protocol/packet_parser.py` has
  been the subject of a multi-week hardening campaign. The git history under
  `git log --grep="fix(parser)"` is a concentrated tour of "weird things real
  devices do": bitmask catalogs, padding records, ghost records from leftover
  bytes, int32 overflow in user arrays, garbage dateTime values.
- **Concurrent cache mutation**: `DatabaseWriter._device_cache` is touched from
  multiple connection handlers and from the periodic flush task. Reviewers
  looking for concurrency bugs should start there — the `asyncio.Lock`
  protection is part of the current hardening pass.
- **Tenant leaks in raw SQL**: `dashboard.service.ts` is the only place where
  the repository pattern is bypassed. Every query there must bind `tenantId`
  explicitly; review carefully when adding new aggregations.
- **Refresh token races in the browser**: `web/app/lib/apollo-client.ts`
  queues concurrent requests during a refresh. Breaking that queue is how
  "random 401s" tend to re-appear.

## Known tradeoffs we made on purpose

- **Code-first GraphQL** means there is no `.graphql` file to read — the schema
  lives in `@Resolver` decorators. This is deliberate ([ADR-0004](./adr/0004-graphql-first-api.md))
  and keeps resolver + type definitions in one place.
- **No root-level Python tree**. The repo used to have `src/`, `tests/`, and
  `alembic/` at the root — those are gone ([ADR-0001](./adr/0001-monorepo-layout.md)).
  If you see a reference to them in historical docs, it's stale.
- **Sync database reads in the platform, async writes in the ingestor**.
  TypeORM on the platform side is not the async driver; NestJS request-scoped
  providers give us predictable connection lifetimes, and read latency on the
  query path is dominated by Postgres, not the driver. The ingestor's write
  path is the only place where async matters for throughput.
- **Memory buffer, not a queue**, between the TCP read path and the DB write
  path. A proper durable queue (Kafka, NATS JetStream) was considered and
  rejected for the current scale — the in-memory buffer is bounded, the flush
  interval is short (5s default), and the tradeoff is documented in
  [ADR-0005](./adr/0005-async-batch-writer.md).

## Getting oriented in git

- `git log --oneline --graph` — most recent work is the parser hardening pass
  and the repo cleanup for public release
- `git log --grep="fix(parser)"` — history of parser bugfixes
- `git log -- platform/src/common/tenant/` — multi-tenancy evolution
- `git log -- ingestor/src/database/writer.py` — batch writer history
