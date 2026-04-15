# ADR-0004: GraphQL-first API with DataLoader-based N+1 protection

- Status: Accepted
- Date: 2026-02-20

## Context

The web dashboard needs a handful of composite views — "devices on this operation
with their latest telemetry, current geofence status, and last alert" — that each
map to three to five REST calls under a traditional CRUD API. Dashboard page loads
were either slow (sequential REST calls) or fragile (parallel calls with manual
join-client-side logic). The team has strong TypeScript types already and the
platform is single-language on the API side.

Candidates:

1. **REST + custom aggregation endpoints** — pragmatic but endpoints proliferate and
   the client still does join logic on undocumented shapes.
2. **GraphQL-first with code-first schema** — one endpoint, strong types end-to-end,
   DataLoaders for N+1, the client composes the shape it needs.
3. **tRPC** — considered and rejected: it would lock out the future REST gateway we
   want for external integrations, and our auth model (JWT + rotating refresh) is
   already GraphQL-framework-compatible.

## Decision

Adopt GraphQL as the primary API:

- Apollo Server via `@nestjs/graphql` in **code-first** mode (resolvers declare
  schema; no hand-written `.graphql` files)
- Per-request `DataLoader` instances for each batched lookup (tenants, vehicles,
  telemetry-latest, devices) wired up in `platform/src/graphql/dataloader.service.ts`
- Global **error-metrics** and **complexity** plugins — the first exports counters on
  error codes, the second rejects queries whose cost exceeds a threshold before they
  hit the DB
- A tiny set of REST endpoints survives for: `/auth/login`, `/auth/refresh`,
  `/health`. Everything else is GraphQL.
- The web client uses `graphql-codegen` to generate typed operations into
  `web/src/generated/`; hand-written `any`-typed responses are disallowed (see ADR
  followups).

## Consequences

**Buys us**
- Dashboard pages do one round trip for composite views
- Typed operations end-to-end; the web client has no `as Record<string, any>` casts
  after the codegen refactor
- Complexity plugin is a real brake on accidental "give me everything" queries from
  the client
- Subscriptions for realtime telemetry fall out for free alongside the Bull-backed
  alert flow

**Costs us**
- GraphQL learning curve for contributors coming from REST
- Client cache invalidation requires Apollo cache discipline; mutations return the
  updated entity so normalized cache keys stay consistent
- DataLoaders must be per-request, never singletons — a shared DataLoader would
  cache across tenants. Enforced by NestJS request scope.

**Sharp edges**
- Code-first schema means the source of truth lives in `@Resolver` files, not in a
  `.graphql` file. Reviewers who want to see "the schema" should run
  `npx @nestjs/cli graphql:generate-schema` or inspect the Apollo playground at
  `/graphql` in dev.
- Raw SQL aggregations in `dashboard/dashboard.service.ts` bypass the repository
  layer and must bind `tenantId` explicitly — covered in ADR-0002's sharp edges.
