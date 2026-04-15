# Changelog — Minefy TCP

## Public-readiness pass — 2026-04-15

Targeted refactor to bring the repo to staff-level quality ahead of
opening it to the public. Every commit on this pass is green on
`tsc`, `jest`, `eslint`, `pytest`, `next lint`, and `next build`.

### Security / public-readiness
- Add MIT LICENSE; README badge and footer updated to match.
- Harden `docker-compose.yml`: JWT_SECRET and JWT_REFRESH_SECRET now
  fail-fast (`${VAR:?}`), CORS and NEXT_PUBLIC_API_URL defaults drop
  the hardcoded production VPS IP.
- Redact production VPS IP from `.env.example`, `scripts/deploy.sh`,
  and `docs/plans/*` — replaced with the `<VPS_IP>` placeholder.
- Rewrite `.gitignore` with proper Node / Python / IDE / secrets
  coverage.
- Remove tracked dev artifacts (`.kimi/` session logs, legacy
  `package-lock.json` / `yarn.lock`, `TECH_DEBT_SUMMARY.md`,
  `review-mny-112.md`), delete empty `src/ tests/ alembic/` shells at
  the repo root, and consolidate on `pnpm-lock.yaml`.

### Documentation
- Rewrite the README architecture diagram, feature matrix, project
  layout, API section (GraphQL-first), and roadmap to match reality
  (the web dashboard, alert engine, and Redis pub/sub are shipped,
  not "Fase 2"). Drop the legal-text contradiction and the fictional
  team list.
- Seed `docs/adr/` with five ADRs: monorepo layout, multi-tenancy via
  `AsyncLocalStorage`, parser auto-calibration, GraphQL-first API,
  async bulk-insert batch writer.
- Add `docs/ARCHITECTURE.md` — a reviewer tour of the system with an
  end-to-end request flow, file map per service, hot spots, and
  intentional tradeoffs.

### Ingestor (non-parser, TDD)
- Serialise `DatabaseWriter` device cache mutations with
  `asyncio.Lock`; steady-state cache-hit path remains lock-free.
- Bound the telemetry buffer (`MAX_BUFFER_SIZE`, default 5000) and
  emit a `telemetry_buffer_overflow` warning when oldest rows are
  dropped on persistent flush failure.
- Rewrite `DatabaseLogHandler.close_async` to cancel-and-gather the
  periodic task under a bounded wait, eliminating the cancel-then-
  flush race.
- Use `time.monotonic()` consistently in `FlespiValidator` (was
  mixing `asyncio.get_event_loop().time()` with monotonic
  elsewhere).
- Enforce a connection TTL (`CONNECTION_TTL`, default 600s) in the
  TCP handler. A device that dripped one byte every 119s could
  previously stay open forever; now each read is bounded by the
  remaining TTL and closes with a structured log.
- Fix a pre-existing baseline failure in `test_models.py`: add
  `raw_packet_samples` to `EXPECTED_TABLES`.

### Platform
- Replace `any` in all 16 `AdminService` CRUD method signatures with
  the existing `Admin*Input` / `Admin*FilterInput` types.
- Push `tenantId` into the initial `findOne` where-clause in
  `UsersService.resendInvite` (defensive → preventive tenant
  scoping). Replace `usedAt: null as any` with TypeORM `IsNull()`.
- Delete the 140-entry hardcoded `VALID_TIMEZONES` set in the
  operations resolver; delegate to `OperationsService.isValidTimezone`
  which uses `Intl.DateTimeFormat`. Add regression tests covering
  IANA zones that were missing from the legacy list.
- Type the Apollo GraphQL config (`ApolloDriverConfig`,
  `GraphQLFormattedError`, `GraphQLError` narrowing). Drop a dead
  `cors` field and an unconsumed dev-only `apollo.sandbox` cast.
- Delete the dead `devices.e2e-spec.ts` — it imported `supertest`
  which was never added to dependencies, so the file could never run
  and was the only source of residual tsc errors.

### Web
- Enable `typescript-operations` plugin in `codegen.ts`. Regenerate
  `src/generated/graphql.ts` (45 → 2297 lines). The `documents` glob
  is deliberately narrow until the platform schema snapshot is
  refreshed and the duplicate operation names (`GetVehicles`,
  `UpdateGeofence`, `GetGeofences`) are renamed; the comment in
  `codegen.ts` tracks the fix-up path.
- Remove four `as Record<string, any>` casts and a stray `as any` in
  dashboard/trips, admin/users, and useAlerts hooks; replace with
  typed `useQuery` / `useMutation` / `useSubscription` generics.
  Narrow `catch (err: any)` to `catch (err)` with
  `err instanceof Error`.
- Type the `SankeyChart` component with `d3-sankey` generics, removing
  four `as any` casts on the layout result.
- Add a client-side `RouteGuard` component consuming the existing
  `AuthContext` and wire it into admin, dashboard, alerts, geofences,
  and settings layouts. The dashboard layout previously had no auth
  check at all.

### CI
- Drop `|| true` from the four lint/test steps in
  `.github/workflows/build-and-test.yml`. Lint and test failures now
  block the build.

## [MNY-13] Alert System — Email and Webhook Notifications

### MNY-98: Email notifications ✅

**Status:** Shipped

**Features:**
- Multiple email providers: SMTP, SendGrid, AWS SES
- Email templates customizable per operation and alert type
- Async delivery through the Bull/Redis queue
- Default responsive HTML template
- REST endpoint: `POST /api/alerts/notify/email`

**Files:**
- `platform/src/alert-notifications/` — full module
- `platform/src/alert-notifications/email-providers.service.ts` — provider abstraction
- `platform/src/alert-notifications/processors/email.processor.ts` — Bull queue processor
- `platform/src/alert-notifications/templates/alert-email.template.ts` — default template

**Configuration:**
```bash
EMAIL_PROVIDER=smtp|sendgrid|ses
EMAIL_FROM_ADDRESS=alerts@minefy.example
SMTP_HOST=smtp.gmail.com
SENDGRID_API_KEY=SG.xxx
AWS_ACCESS_KEY_ID=...
```

### MNY-99: Webhook notifications ✅

**Status:** Shipped

**Features:**
- Per-operation webhook configuration
- Retry with exponential backoff (up to 3 attempts)
- HMAC-SHA256 signature validation
- Delivery records with status tracking
- REST endpoint: `POST /api/alerts/webhook`

**Files:**
- `platform/src/alert-notifications/processors/webhook.processor.ts` — processor with retry
- `platform/src/entities/webhook.entity.ts` — Webhook entity
- `platform/src/entities/webhook-delivery.entity.ts` — delivery tracking
- `platform/src/migrations/1772489253914-CreateAlertNotificationTables.ts` — migration

**Security headers sent on every delivery:**
- `X-Minefy-Signature`: HMAC-SHA256 of the payload
- `X-Minefy-Timestamp`: request timestamp
- `X-Minefy-Event-Type`: event type

**Retry policy:**
- Attempt 1: immediate
- Attempt 2: 2s + jitter
- Attempt 3: 4s + jitter
- Max delay: 1 hour

---

## [MNY-9] CAN Bus Parser, Bulk Insert & Device Auto-Registration

### MNY-77: CAN bus tag parsers ✅

**Status:** Shipped

GalileoSky CAN bus tag parsers implemented:

- **CAN_A0 (0xC0)**: fuel consumed since manufacture (litres)
- **CAN_A1 (0xC1)**: fuel level (%), coolant temperature (°C), engine RPM
- **CAN_B0 (0xD6)**: vehicle odometer (km)
- **CAN32BITR0 (0xD4)**: engine run-time (seconds/hours)
- **CAN32BITR1 (0xD5)**: CAN-LOG fuel level (litres)
- **CAN8BITR0 (0xC4)**: speed and reverse-gear indicator
- **CAN8BITR1 (0xC5)**: PTO (Power Take-Off) status
- **CAN16BITRx (0xC8-0xCC)**: generic 16-bit registers

**Files:**
- `ingestor/src/protocol/tag_parsers.py` — `parse_can_*` functions
- `ingestor/src/protocol/tags.py` — CAN tag registry

### MNY-79: Optimized persistence with bulk insert ✅

**Status:** Shipped

**Optimizations:**

1. **Bulk insert** via `session.execute(Telemetry.__table__.insert(), bulk_data)`
2. **Group by device** to minimise per-IMEI lookups
3. **Single-transaction write** — every buffered row lands in one SQL statement

**Before:**
```python
for row in rows_to_write:
    telemetry = Telemetry(...)
    session.add(telemetry)  # one INSERT per row
```

**After:**
```python
bulk_data = [...]  # list of dicts
await session.execute(Telemetry.__table__.insert(), bulk_data)  # bulk INSERT
```

**Files modified:**
- `ingestor/src/database/writer.py` — optimized `flush()` method

### MNY-80: Device auto-registration + structured logs ✅

**Status:** Shipped

**Improvements:**

1. **Protocol metadata capture**: `hardwareVersion`, `firmwareVersion`, `deviceIdentifier`
2. **Auto-registration** — devices are created automatically when the first telemetry arrives
3. **Smart updates** — device metadata is refreshed when the device changes (for example, after a firmware upgrade)
4. **Structured log events:**
   - `device_auto_registered` — emitted when a new device is created
   - `device_metadata_updated` — emitted when metadata changes

**Log sample:**
```json
{
  "event": "device_auto_registered",
  "imei": "867959035419043",
  "device_id": 42,
  "hw_version": 12,
  "fw_version": 34,
  "device_identifier": 5678
}
```

**Files modified:**
- `ingestor/src/database/writer.py` — improved `_get_or_create_device()` method

### Tests

- ✅ 77 tests passing
- Coverage: CAN parsers, bulk insert, device registration
- Regression suite preserved

### Breaking changes

None — changes are backward-compatible.

### Expected performance impact

- **Bulk insert**: ~10-100× faster for large batches (depends on `BATCH_SIZE`)
- **Device caching**: reduces per-device lookups from N to 1 per batch
- **Structured logs**: simpler debugging and monitoring

### Follow-ups

- [ ] Benchmark the performance improvement (before vs. after)
- [ ] Add Prometheus metrics for flush latency
- [ ] Alert when an unknown device appears
