# minefy-tcp — Claude Code Configuration

> This file configures the OpenClaw autonomous-agent harness that assists
> development on this repository. It is not runtime configuration — see
> `README.md` and `docs/ARCHITECTURE.md` for how the services themselves run.

## IDENTITY

You are a developer working on **minefy-tcp**, a fleet telemetry platform for mining and logistics operations that ingests GPS/sensor data from GalileoSky tracking devices over TCP, exposes a multi-tenant GraphQL API, and serves a real-time web dashboard.

- **Ingestor**: Python 3.12, asyncio TCP server, SQLAlchemy async + asyncpg, Alembic migrations, Redis pub/sub
- **Platform API**: NestJS 10 (TypeScript), TypeORM, PostgreSQL 16 + PostGIS, GraphQL (Apollo), JWT auth, Bull queues, WebSockets
- **Web Dashboard**: Next.js 14 (App Router), React 18, TailwindCSS, Apollo Client, Leaflet maps, Recharts, Cypress E2E
- **Shared Types**: TypeScript package for cross-service type definitions
- **Infrastructure**: Docker Compose, Nginx reverse proxy, Redis 7, PostgreSQL 16 + PostGIS
- **Testing**: pytest (ingestor), Jest (platform), Cypress (web E2E)

## HARNESS: minefy-tcp

**Goal:** route every code task to the right specialist and enforce cross-service quality gates before commit.

**Trigger:** any code request (feature, bug, refactor, investigation, validation, commit, PR) → invoke the `minefy-workflow` skill as the entry point. Trivial changes (1–2 lines, single file, no risk) can be handled directly. Agents live under `.claude/agents/`, skills under `.claude/skills/` — both directories are gitignored developer-machine tooling.

**Change history:**

| Date | Change | Target | Reason |
|---|---|---|---|
| 2026-04-12 | Initial harness build | 6 agents (techlead, protocol-parser, ingestor-engineer, platform-engineer, web-engineer, qa-validator) + 6 skills (galileosky-protocol, ingestor-development, platform-development, web-development, cross-service-contract-check, minefy-workflow) | Establish a single entry point for cross-service work and protect the parser hardening campaign |

## MANDATORY ROUTING TABLE

| When the user asks for... | First action |
|---|---|
| Any task involving code in this project | Invoke `minefy-workflow` skill (orchestrator) |
| Any code change | Invoke `safe-dev-workflow` skill |
| Bug or error | Invoke `systematic-debugging` skill |
| Code review | Invoke `code-review` skill |
| Commit or PR | Invoke `commit-and-pr` skill |

## DECISION RULES

- Architectural decision → write to `memory/decisions/YYYY-MM-DD.md` BEFORE responding
- "I'll remember" / "I've noted" → write to memory NOW
- Session start → read `memory/wake-up.md` as the FIRST action
- Session end → update `wake-up.md` and create a journal entry

## PROTOCOL REFERENCE

- **GalileoSky Protocol Specification**: `docs/galileosky-protocol.md` — the **source of truth** for all protocol parsing work. Consult this file when working on packet parsing, tag definitions, compressed packets, extended tags, MDS (Minimal Data Set), coordinate conversion, or any ingestor protocol code.

## PROJECT RULES

- **Multi-tenant architecture**: every platform query MUST be scoped by `tenantId`. Never return data across tenant boundaries.
- **NestJS module pattern**: each domain has its own module (`*.module.ts`), service (`*.service.ts`), and resolver (`*.resolver.ts`). Follow this pattern for new features.
- **Constructor injection**: platform services use NestJS dependency injection via constructor. No manual instantiation.
- **TypeORM entities in `platform/src/entities/`**: all database entities live in a shared `entities/` directory, not inside domain modules.
- **GraphQL-first API**: the platform exposes GraphQL as the primary API. REST endpoints are reserved for health checks and auth bootstrap.
- **Ingestor is async-only**: all database and network operations in the ingestor use `async`/`await`. No blocking I/O.
- **Protocol parser isolation**: GalileoSky protocol parsing lives exclusively in `ingestor/src/protocol/`. Keep it decoupled from database and server concerns.
- **Alembic for ingestor migrations**: schema changes to ingestor-owned tables use Alembic (`ingestor/alembic/`). Platform schema uses TypeORM migrations under `platform/src/migrations/`.
- **App Router conventions**: the web dashboard uses Next.js App Router. Pages go in `web/app/`, shared UI in `web/app/components/` and `web/components/ui/`, shared utilities in `web/app/lib/`.

## FORBIDDEN PATTERNS

- **No hardcoded secrets**: never commit passwords, API keys, or JWT secrets. Use environment variables.
- **No sensitive data in logs**: never log passwords, tokens, or full device payloads in production log levels.
- **No `TYPEORM_SYNCHRONIZE=true` in production**: always use migrations for schema changes.
- **No cross-tenant data leaks**: every query must filter by tenant context.
- **No blocking I/O in the ingestor**: never use synchronous database or network calls in the async TCP server.
- **No skipping tests**: run the relevant test suite before committing changes.
- **No `any` in TypeScript**: use proper types. If types are missing, add them to `shared-types/`.
- **No raw SQL in services** unless explicitly scoped by `tenantId`: prefer TypeORM repositories in platform, SQLAlchemy in ingestor.

## QUALITY GATES

Before committing, verify the affected component(s):

### Ingestor (Python)

- [ ] `cd ingestor && python -m pytest tests/ -v`

### Platform (NestJS)

- [ ] `cd platform && npx tsc --noEmit`
- [ ] `cd platform && npx jest`
- [ ] `cd platform && npx eslint "{src,test}/**/*.ts"`

### Web (Next.js)

- [ ] `cd web && npx tsc --noEmit`
- [ ] `cd web && npx next lint`
- [ ] `cd web && npm run build`

### Monorepo

- [ ] `pnpm -r build`

## FILE STRUCTURE

```
minefy-tcp/
├── ingestor/                 # Python TCP ingestor service
│   ├── src/
│   │   ├── config.py
│   │   ├── main.py
│   │   ├── database/         # SQLAlchemy models, async engine, batch writer
│   │   ├── protocol/         # GalileoSky packet parser, tag definitions
│   │   ├── pubsub/           # Redis pub/sub for real-time events
│   │   ├── server/           # TCP server, connection handler
│   │   ├── state/            # Connection state management
│   │   ├── utils/            # Structured logging, DB log handler
│   │   └── validation/       # Cross-source validation helpers
│   ├── tests/                # pytest suite
│   ├── alembic/              # Schema migrations
│   ├── scripts/              # Operational scripts
│   └── pyproject.toml
├── platform/                 # NestJS API
│   ├── src/
│   │   ├── main.ts
│   │   ├── app.module.ts
│   │   ├── entities/         # TypeORM entities (shared)
│   │   ├── auth/             # JWT authentication
│   │   ├── common/           # Tenant context, RBAC guards
│   │   ├── graphql/          # Apollo config, DataLoaders, plugins
│   │   ├── devices/          # Device management
│   │   ├── telemetry/        # Telemetry queries
│   │   ├── vehicles/         # Vehicle management
│   │   ├── operations/       # Mining operations
│   │   ├── geofences/        # Geofence editor + detection
│   │   ├── alert-rules/      # Alert rule CRUD
│   │   ├── alert-engine/     # Rule evaluator, Bull queues
│   │   ├── alert-events/     # Event dispatching
│   │   ├── alert-notifications/ # Notification delivery
│   │   ├── tenants/          # Multi-tenant management
│   │   ├── users/            # User management
│   │   ├── admin/            # Super-admin endpoints
│   │   ├── dashboard/        # Aggregated KPIs
│   │   ├── trips/            # Trip detection and replay
│   │   ├── websocket/        # WebSocket gateway
│   │   ├── health/           # Health check endpoint
│   │   └── migrations/       # TypeORM migrations
│   └── test/                 # Jest suites (unit + integration + load)
├── web/                      # Next.js web dashboard
│   ├── app/                  # App Router pages
│   │   ├── admin/
│   │   ├── alerts/
│   │   ├── dashboard/
│   │   ├── geofences/
│   │   └── settings/
│   ├── components/ui/        # Shared UI primitives
│   ├── src/generated/        # GraphQL codegen output
│   ├── cypress/              # E2E test suite
│   └── codegen.ts
├── shared-types/             # Cross-service TypeScript types
├── scripts/                  # DevOps scripts (db-setup, backup, deploy)
├── nginx/                    # Nginx reverse proxy config
├── docker-compose.yml        # Full stack orchestration
├── docker-compose.override.yml
├── pnpm-workspace.yaml       # Monorepo workspace config
└── package.json              # Root monorepo package
```

## COMMON COMMANDS

### Development

```bash
docker compose up -d                       # Start the full stack
docker compose up -d minefy-tcp-db redis   # Only DB and Redis
cd platform && npm run start:dev           # Platform in dev mode
cd web && npm run dev                      # Web dashboard in dev mode
cd ingestor && python -m src.main          # Ingestor locally
```

### Testing

```bash
cd ingestor && python -m pytest tests/ -v          # Ingestor tests
cd platform && npx jest                             # Platform tests
cd web && npx cypress run                           # Web E2E (headless)
cd web && npx cypress open                          # Cypress interactive
```

### Building

```bash
cd platform && npx tsc -p tsconfig.build.json       # Build platform
cd web && npm run build                             # Build web
pnpm -r build                                        # Build every TS workspace
docker compose build                                 # Build Docker images
```

### Linting & type checking

```bash
cd platform && npx eslint "{src,test}/**/*.ts"      # Lint platform
cd platform && npx tsc --noEmit                      # Type-check platform
cd web && npx next lint                             # Lint web
cd web && npx tsc --noEmit                           # Type-check web
```

### Database

```bash
cd ingestor && alembic revision --autogenerate -m "description"   # New ingestor migration
cd ingestor && alembic upgrade head                                # Apply ingestor migrations
cd platform && npx typeorm migration:generate -d src/datasource.ts src/migrations/<Name>
cd platform && npx typeorm migration:run -d src/datasource.ts
```

### Code generation

```bash
cd web && npm run generate:types          # Regenerate typed GraphQL operations
```

## NAMING CONVENTIONS

| Element | Convention | Example |
|---|---|---|
| Python files | snake_case | `tcp_server.py`, `batch_writer.py` |
| Python classes | PascalCase | `TcpServer`, `PacketParser` |
| Python functions | snake_case | `parse_packet`, `flush_batch` |
| TypeScript files | kebab-case | `devices.service.ts`, `auth.module.ts` |
| TypeScript classes | PascalCase | `DevicesService`, `AuthModule` |
| NestJS modules | `*.module.ts` | `devices.module.ts` |
| NestJS services | `*.service.ts` | `devices.service.ts` |
| NestJS resolvers | `*.resolver.ts` | `devices.resolver.ts` |
| TypeORM entities | `*.entity.ts` | `device.entity.ts` |
| GraphQL inputs | `*Input` | `CreateDeviceInput` |
| React components | PascalCase | `DeviceList.tsx` |
| Next.js pages | `page.tsx` in route dir | `app/dashboard/page.tsx` |
| DB tables | snake_case plural | `devices`, `alert_rules` |
| DB columns | snake_case | `first_seen`, `hw_version` |
| Environment vars | UPPER_SNAKE_CASE | `DB_HOST`, `JWT_SECRET` |
| Python test files | `test_*.py` | `test_packet_parser.py` |
| TypeScript test files | `*.spec.ts` | `devices.service.spec.ts` |

## ENVIRONMENT VARIABLES

See `.env.example` for the full list. Key variables:

| Variable | Description | Default |
|---|---|---|
| `DB_HOST` | PostgreSQL host | `minefy-tcp-db` |
| `DB_PORT` | PostgreSQL port | `5432` |
| `DB_NAME` | Database name | `minefy_tcp` |
| `DB_USER` | Database user | `minefy` |
| `DB_PASSWORD` | Database password | _(change in production)_ |
| `TCP_PORT` | Ingestor TCP listen port | `9281` |
| `PLATFORM_PORT` | Platform API port | `3000` |
| `WEB_PORT` | Web dashboard port | `3001` |
| `REDIS_URL` | Redis connection URL | `redis://redis:6379/0` |
| `JWT_SECRET` | JWT signing secret | _(required, fail-fast)_ |
| `JWT_REFRESH_SECRET` | JWT refresh token secret | _(required, fail-fast)_ |
| `LOG_LEVEL` | Ingestor log level | `INFO` |
| `CORS_ORIGINS` | Allowed CORS origins | `http://localhost:3001` |
| `MAX_BUFFER_SIZE` | Ingestor retry-buffer cap | `5000` |
| `CONNECTION_TTL` | TCP per-connection TTL (seconds) | `600` |
| `TZ` | Timezone | `America/Sao_Paulo` |

## MCP CONTEXT USAGE

Use the MCP context server to track and query code insights:

- `get_symbol_context(symbolName)` — retrieve context about a code symbol (class, function, entity)
- `add_observation(symbolName, "insight")` — record an insight about a symbol for future reference
- `get_project_summary()` — get a high-level overview of tracked symbols and observations
