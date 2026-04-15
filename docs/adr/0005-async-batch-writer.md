# ADR-0005: Async bulk-insert batch writer instead of per-record ORM writes

- Status: Accepted
- Date: 2026-02-22

## Context

A single connected device sends one telemetry record every 1-5 seconds. At a modest
fleet of 2,000 connected devices that is 400-2,000 inserts per second sustained.
Each record is ~80 columns wide including a PostGIS geography point. The first
prototype used the SQLAlchemy async ORM with one `session.add()` + `session.commit()`
per record and fell over at ~150 records/second — the ORM overhead and per-row
round trip dominated.

Options weighed:

1. **One commit per record via ORM** — simplest, benchmarked as above, insufficient
2. **Chunked ORM bulk (session.add_all + commit)** — still round-trips through the
   unit of work, benchmarks ~400 rec/s
3. **Core-level bulk INSERT with asyncpg** — bypasses the ORM unit of work, uses
   `Table.insert()`, benchmarks ~3,500 rec/s on the same hardware

## Decision

Write telemetry via a dedicated `DatabaseWriter` that:

- Accepts records onto an in-memory buffer from the TCP connection handlers
- Flushes on either `BATCH_SIZE` records (default 50) or `BATCH_FLUSH_INTERVAL`
  seconds (default 5), whichever fires first
- On flush, uses `Telemetry.__table__.insert()` with a list of row dicts — one
  round-trip, no ORM session, no change tracking
- Maintains a small per-batch device cache (`device_id → tenant_id`, operation_id)
  so the hot path doesn't re-query device ownership every row
- Re-prepends failed rows to the buffer head on flush exceptions so a transient DB
  blip does not drop data
- Publishes `telemetry:received` to Redis fire-and-forget behind a circuit breaker so
  pub/sub failure never blocks the ingest path

Reads go through the ORM. **Only writes are bypassed.**

## Consequences

**Buys us**
- Headroom — the benchmark-to-limit ratio is enough that a single ingestor instance
  can absorb full burst traffic from the existing fleet with overhead for growth
- Predictable latency — the flush cadence decouples network variance from DB variance
- Graceful degradation — Redis outages degrade real-time push but not ingest

**Costs us**
- Bypassing the ORM means we do not get automatic relationship hydration, cascade
  behavior, or events. `DatabaseWriter` manually normalises records into their table
  shape before insert.
- The buffer is held in memory. On process crash, un-flushed records are lost.
  Mitigated by short flush interval (5s) and graceful shutdown that drains the
  buffer before the TCP server stops accepting connections.

**Sharp edges**
- **Cache coherence**: `_device_cache` is a shared dict. When multiple connection
  handlers call into the same writer concurrently, access must be serialized. This
  is being tightened (see follow-up in the ingestor hardening pass) with an
  `asyncio.Lock` around cache mutations.
- **Unbounded buffer on persistent failure**: if every flush attempt fails, the
  buffer grows without bound and can OOM. The current guard is a bounded
  `max_buffer_size` (newly introduced) that drops oldest records with a loud warning
  rather than crashing the process.
