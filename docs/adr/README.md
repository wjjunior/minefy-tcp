# Architectural Decision Records

Each ADR captures **one** load-bearing decision: the context that forced the call, the
choice we made, and what we gave up. Kept short on purpose — a reader should be able
to absorb any ADR in under 3 minutes.

| ID | Title | Status |
|---|---|---|
| [0001](./0001-monorepo-layout.md) | Monorepo with per-service workspaces and a single lockfile | Accepted |
| [0002](./0002-multi-tenancy-via-asynclocalstorage.md) | Enforce multi-tenancy via `AsyncLocalStorage`, not per-query plumbing | Accepted |
| [0003](./0003-parser-auto-calibration.md) | Auto-calibrate per-device tag sizes in the GalileoSky parser | Accepted |
| [0004](./0004-graphql-first-api.md) | GraphQL-first API with DataLoader-based N+1 protection | Accepted |
| [0005](./0005-async-batch-writer.md) | Async bulk-insert batch writer instead of per-record ORM writes | Accepted |

## Format

```
# ADR-NNNN: Short title in imperative mood

- Status: Proposed | Accepted | Superseded by ADR-XXXX
- Date: YYYY-MM-DD

## Context
Why are we even talking about this. What forces the decision.

## Decision
What we chose, in one or two paragraphs.

## Consequences
What this buys us. What it costs us. Known sharp edges.
```
