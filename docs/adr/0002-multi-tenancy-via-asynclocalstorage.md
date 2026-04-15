# ADR-0002: Enforce multi-tenancy via `AsyncLocalStorage`, not per-query plumbing

- Status: Accepted
- Date: 2026-02-24

## Context

The platform is multi-tenant: every row in `devices`, `vehicles`, `telemetry`,
`geofences`, `alert_rules`, `alert_events`, `trips`, etc. is owned by exactly one
`tenant_id`, and a tenant must never see another tenant's data. Two candidate
approaches were weighed:

1. **Per-query plumbing** — pass `tenantId` into every service method, every
   repository call, every GraphQL resolver, and trust engineers to remember it.
2. **Ambient context** — extract `tenantId` once from the JWT at the edge and make it
   available implicitly to every downstream call via Node's `AsyncLocalStorage`.

Option 1 was tried in the first week and immediately produced two near-misses: a
`findOne({ where: { id } })` that forgot the `tenantId` filter and a dashboard raw
SQL aggregation that joined across tenants. Neither was caught by unit tests because
both "worked" in a single-tenant test harness.

## Decision

Introduce `TenantContext` as a thin wrapper around `AsyncLocalStorage`:

```ts
TenantContext.run({ tenantId, userId, role }, async () => {
  // any code here — resolvers, services, repositories, DataLoaders — can read
  // TenantContext.getTenantId() without having it passed in
});
```

`TenantInterceptor` sits in the NestJS request pipeline, reads the JWT payload,
calls `TenantContext.run(...)`, and all downstream work executes inside that store.
Services never accept a `tenantId` parameter; they call `TenantContext.getTenantId()`.
Queries include the filter as a **first-class WHERE clause at the repository layer**,
not as an after-the-fact assertion.

For raw SQL (e.g. dashboard aggregations) the `tenantId` parameter is bound at query
build time; for TypeORM repositories the base repo pattern forbids queries without a
tenant filter.

## Consequences

**Buys us**
- A forgotten `tenantId` argument is now impossible — there is no argument to forget
- Tests that exercise the real middleware chain catch tenant leaks automatically
- GraphQL DataLoaders can batch per-tenant transparently
- Cross-tenant audit is a grep for `TenantContext.run` call sites, not every query

**Costs us**
- Any code path that runs **outside** a request (Bull workers, cron jobs, WebSocket
  gateways) must explicitly wrap its work in `TenantContext.run(...)`. Forgetting this
  produces a clean "no tenant in context" error rather than a silent leak — the
  failure mode is loud and fast, which is the whole point.
- Developers new to Node often confuse `AsyncLocalStorage` with thread-locals; the
  CONTRIBUTING guide calls this out.

**Sharp edges**
- `findOne({ where: { id } })` is still syntactically legal. Reviewers must still
  push the tenant filter into the initial query, not bolt it on as a post-load check.
  The ongoing code-quality pass is tightening this in services that predate the ADR.
