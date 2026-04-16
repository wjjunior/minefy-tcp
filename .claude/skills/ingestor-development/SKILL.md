---
name: ingestor-development
description: Use whenever working on the Python ingestor service for minefy-tcp — async TCP server, SQLAlchemy/asyncpg, batch writer, Redis pub/sub, connection state, Alembic migrations, or any code in ingestor/ that is NOT protocol parsing. Trigger on terms like "ingestor", "TCP server", "batch writer", "alembic", "asyncio", "asyncpg", "pubsub", "connection state".
---

# Ingestor Development Patterns

## Stack

- Python 3.12
- `asyncio` event loop (uvloop optional)
- SQLAlchemy 2.x async + `asyncpg`
- `redis.asyncio` for pub/sub
- Alembic for migrations
- pytest + pytest-asyncio for tests

## Layout

```
ingestor/
├── src/
│   ├── config.py        # Settings (pydantic-settings)
│   ├── main.py          # entry point — server boot
│   ├── server/          # TCP server, connection_handler
│   ├── database/        # engine, session, batch_writer, models
│   ├── protocol/        # PARSER — do not touch here (see protocol-parser)
│   ├── pubsub/          # Redis publisher
│   ├── state/           # connection state cache
│   ├── validation/      # data validators
│   └── utils/           # logging, helpers
├── tests/               # pytest
└── alembic/             # migrations
```

## Master rule: ASYNC ONLY

ZERO blocking I/O on the event loop. Everything that does I/O is `async`:
- DB → `AsyncSession` + `await session.execute(...)`
- Redis → `redis.asyncio`
- HTTP → `httpx.AsyncClient` (not `requests`)
- Sleep → `await asyncio.sleep()` (not `time.sleep`)

If you need to run blocking third-party library code: `await asyncio.to_thread(func, args)`.

## TCP Server pattern

- `asyncio.start_server` creates the listener
- Each connection = 1 task (`connection_handler`)
- Connection state lives in `state/` (dict or TTL cache) indexed by IMEI (not by socket — devices reconnect)
- Reads are `await reader.read(N)` with timeout via `asyncio.wait_for`
- Always handle `ConnectionResetError`, `IncompleteReadError`, `TimeoutError` separately

## Batch Writer pattern (HOT PATH)

Batch writer aggregates records and flushes in bulk to the DB. Changes here affect throughput of the entire fleet.

Principles:
- **Batch size** vs **flush latency** — explicit trade-off, configurable.
- **Backpressure**: if the DB is slow, the queue cannot grow indefinitely. Use `asyncio.Queue` with `maxsize`.
- **Flush error != data loss.** Re-enqueue or persist locally.
- **Metrics**: count inserts, failures, average batch size — expose via structured logging.

Before changing the batch writer:
1. Read the full code
2. Identify all producers and the consumer
3. Measure before (if possible, with synthetic payloads)
4. Change
5. Measure after

## SQLAlchemy async

```python
async with AsyncSessionLocal() as session:
    async with session.begin():
        result = await session.execute(stmt)
        rows = result.scalars().all()
```

- Use `async with session.begin()` for transactions.
- Do NOT use `session.query()` (synchronous). Use `select()` + `session.execute()`.
- Lazy loading does not work — use explicit `selectinload()` or `joinedload()`.

## Redis Pub/Sub

- Publisher is simple: `await redis.publish(channel, json.dumps(payload))`
- Subscribers live in the platform (NestJS), not in the ingestor
- Common channels: `telemetry.<tenantId>`, `events.<tenantId>` — confirm with platform-engineer when creating new ones

## Alembic migrations

```bash
# Generate
cd ingestor && alembic revision --autogenerate -m "short description"

# Apply
cd ingestor && alembic upgrade head

# Revert last
cd ingestor && alembic downgrade -1
```

Rules:
- ALWAYS review the generated SQL — autogenerate gets it wrong with PostGIS, partial indexes, custom types
- Include `downgrade()` when reversal is trivial
- Do NOT rename columns in production without a double-write strategy
- Migrations must run without data loss — test with a production copy when possible

## Logging

- `INFO` = significant events (connection established, batch flushed N rows)
- `DEBUG` = details (each packet, each query)
- `WARNING` = recoverable (parsing failed, retry scheduled)
- `ERROR` = unrecoverable failure within an operation
- **NEVER** log full payload, full IMEI (obfuscate), JWT, secrets at INFO level

## Tests

```bash
# All
cd ingestor && python -m pytest tests/ -v

# Specific module
cd ingestor && python -m pytest tests/test_batch_writer.py -v

# Marker
cd ingestor && python -m pytest tests/ -v -m "not slow"
```

Test patterns:
- Use `pytest-asyncio` (`@pytest.mark.asyncio`)
- Mock the DB only in unit tests — integration tests should use real Postgres (memory says: parser tests run locally; integration tests depend on the stack)
- Async fixtures in `conftest.py`

## Common mistakes

- `requests.get` in async handler → blocks event loop, kills throughput
- `time.sleep` in the loop → same
- Forgetting `await` (silent, returns unconsumed coroutine)
- Sharing `AsyncSession` between tasks (not thread-safe across concurrent tasks)
- Migration without `downgrade` when it would be trivial
- Alembic autogenerate for PostGIS — often needs manual editing

## Operation commands

```bash
# Run locally
cd ingestor && python -m src.main

# Run via docker
docker compose up -d ingestor

# Ingestor logs
docker compose logs -f ingestor
```
