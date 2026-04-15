# ADR-0001: Monorepo with per-service workspaces and a single lockfile

- Status: Accepted
- Date: 2026-02-17

## Context

Three services ship together and share contracts (GraphQL schema, TypeScript types,
domain enums): a Python TCP ingestor, a NestJS API, and a Next.js dashboard. In the
first weeks the repo had two independent Python trees (`src/` at the repo root and
`ingestor/src/`), three lockfiles coexisting (`package-lock.json`, `yarn.lock`,
`pnpm-lock.yaml`), and type definitions duplicated across the TS services. Every
cross-service change cost two PRs and a coordination round, and contributors did not
agree on which package manager to use.

## Decision

Adopt a single monorepo with four workspaces:

- `ingestor/` — Python 3.12 package, its own `pyproject.toml`, own `alembic/`, own tests
- `platform/` — NestJS 10 app
- `web/` — Next.js 14 app
- `shared-types/` — cross-service TypeScript type package consumed by both `platform/` and `web/`

TypeScript workspaces are wired with `pnpm-workspace.yaml` and **pnpm is the only
supported package manager** — `package-lock.json` and `yarn.lock` are banned and the
legacy root-level `src/`, `tests/`, `alembic/` shells have been removed.

Python lives only under `ingestor/` with its own virtualenv; it is intentionally
**not** part of the pnpm workspace. Cross-language contracts are expressed by
mirroring constants in `shared-types/` when they must appear in the TS side, with the
Python side owning the source of truth.

## Consequences

**Buys us**
- One clone, one CI pipeline, one PR for any change that crosses services
- `shared-types/` lets GraphQL operation names and enums stay in sync at build time
- A reviewer sees the whole system flow in a single `git log`
- Removing the duplicate Python tree killed ~30% of the "where does this run?" confusion

**Costs us**
- pnpm workspace protocols (`workspace:*`) require contributors to learn pnpm
- Python and TS tooling remain separate — we cannot do a single `pnpm -r test` that
  also runs pytest; CI has parallel jobs per language
- Any move of code between workspaces is a real git rename, not a free refactor

**Sharp edges**
- Anyone running `npm install` at the root will succeed and break pnpm's linked
  workspace deps; a `preinstall` guard is planned (see `package.json`)
