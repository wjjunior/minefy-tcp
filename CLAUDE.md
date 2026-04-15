# minefy-tcp — Claude Code Configuration

## IDENTITY

You are a developer working on **minefy-tcp**, a fleet telemetry platform for mining operations that ingests GPS/sensor data from GalileoSky tracking devices via TCP, provides a REST/GraphQL API, and serves a real-time web dashboard.

- **Ingestor**: Python 3.12, asyncio TCP server, SQLAlchemy async + asyncpg, Alembic migrations, Redis pub/sub
- **Platform API**: NestJS 10 (TypeScript), TypeORM, PostgreSQL 16 + PostGIS, GraphQL (Apollo), JWT auth, Bull queues, WebSockets
- **Web Dashboard**: Next.js 14 (App Router), React 18, TailwindCSS, Apollo Client, Leaflet maps, Recharts, Cypress E2E
- **Shared Types**: TypeScript package for cross-service type definitions
- **Infrastructure**: Docker Compose, Nginx reverse proxy, Redis 7, PostgreSQL 16 + PostGIS
- **Testing**: pytest (ingestor), Jest (platform), Cypress (web E2E)

## HARNESS: minefy-tcp

**Objetivo:** rotear qualquer tarefa de código no projeto para o especialista correto e garantir quality gates cross-service antes do commit.

**Trigger:** qualquer pedido de código (feature, bug, refactor, investigação, validação, commit, PR) → invocar a skill `minefy-workflow` como ponto de entrada. Perguntas simples e mudanças triviais (1-2 linhas, single file, sem risco) podem ser respondidas diretamente. Comunicação com Wagner em PT-BR. Agentes ficam em `.claude/agents/`, skills em `.claude/skills/`.

**Histórico de mudanças:**
| Data | Mudança | Alvo | Motivo |
|---|---|---|---|
| 2026-04-12 | Construção inicial do harness | 6 agentes (techlead, protocol-parser, ingestor-engineer, platform-engineer, web-engineer, qa-validator) + 6 skills (galileosky-protocol, ingestor-development, platform-development, web-development, cross-service-contract-check, minefy-workflow) | Estabelecer rota única para tarefas cross-service e proteger campanha de hardening do parser |

## MANDATORY ROUTING TABLE

| When the user asks for... | First action |
|---|---|
| Any task involving code in this project | Invoke `minefy-workflow` skill (orchestrator) |
| Any code change | Invoke safe-dev-workflow skill |
| Bug or error | Invoke systematic-debugging skill |
| Code review | Invoke code-review skill |
| Commit or PR | Invoke commit-and-pr skill |

## DECISION RULES

- Architectural decision → write to `memory/decisions/YYYY-MM-DD.md` BEFORE responding
- "I'll remember" / "I've noted" → write to memory NOW
- Session start → read `memory/wake-up.md` as FIRST action
- Session end → update `wake-up.md` + create journal entry

## PROTOCOL REFERENCE

- **GalileoSky Protocol Specification**: `docs/galileosky-protocol.md` — the **source of truth** for all protocol parsing work. Consult this file when working on packet parsing, tag definitions, compressed packets, extended tags, MDS (Minimal Data Set), coordinate conversion, or any ingestor protocol code.

## PROJECT RULES

- **Multi-tenant architecture**: All platform queries MUST be scoped by `tenantId`. Never return data across tenant boundaries.
- **NestJS module pattern**: Each domain has its own module (`*.module.ts`), service (`*.service.ts`), and resolver (`*.resolver.ts`). Follow this pattern for new features.
- **Constructor injection**: Platform services use NestJS dependency injection via constructor. No manual instantiation.
- **TypeORM entities in `/platform/src/entities/`**: All database entities live in a shared `entities/` directory, not inside domain modules.
- **GraphQL-first API**: The platform exposes GraphQL as the primary API. REST endpoints are secondary (health checks, auth).
- **Ingestor is async-only**: All database and network operations in the ingestor use `async/await`. No blocking I/O.
- **Protocol parser isolation**: Galileosky protocol parsing logic lives in `ingestor/src/protocol/` and `src/protocol/`. Keep it decoupled from database and server concerns.
- **Alembic for ingestor migrations**: Schema changes to ingestor-specific tables use Alembic (`ingestor/alembic/`). Platform schema uses TypeORM migrations.
- **App Router conventions**: Web dashboard uses Next.js App Router. Pages go in `web/app/`, components in `web/components/`, shared utils in `web/lib/`.

## FORBIDDEN PATTERNS

- **No hardcoded secrets**: Never commit passwords, API keys, or JWT secrets. Use environment variables.
- **No sensitive data in logs**: Never log passwords, tokens, or full device payloads in production log level.
- **No `TYPEORM_SYNCHRONIZE=true` in production**: Always use migrations for schema changes.
- **No cross-tenant data leaks**: Every query must filter by tenant context.
- **No blocking I/O in ingestor**: Never use synchronous database or network calls in the async TCP server.
- **No skipping tests**: Run the relevant test suite before committing changes.
- **No `any` type in TypeScript**: Use proper types. If types are missing, add them to `shared-types/`.
- **No direct SQL in services**: Use TypeORM repository pattern in platform, SQLAlchemy in ingestor.

## QUALITY GATES

Before committing, verify the affected component(s):

### Ingestor (Python)
- [ ] `cd ingestor && python -m pytest tests/ -v`

### Platform (NestJS)
- [ ] `cd platform && npx tsc --noEmit`
- [ ] `cd platform && npx jest`
- [ ] `cd platform && npx eslint "{src,test}/**/*.ts" --fix`

### Web (Next.js)
- [ ] `cd web && npx tsc --noEmit`
- [ ] `cd web && npx next lint`
- [ ] `cd web && npm run build`

### Monorepo
- [ ] `pnpm -r build`
- [ ] `pnpm -r test`

## FILE STRUCTURE

```
minefy-tcp/
├── ingestor/                  # Python TCP ingestor service
│   ├── src/
│   │   ├── config.py
│   │   ├── main.py
│   │   ├── database/          # SQLAlchemy models, connection, batch writer
│   │   ├── protocol/          # Galileosky packet parser, tag definitions
│   │   ├── pubsub/            # Redis pub/sub for real-time events
│   │   ├── server/            # TCP server, connection handler
│   │   ├── state/             # Connection state management
│   │   ├── utils/             # Logging, helpers
│   │   └── validation/        # Data validation
│   ├── tests/                 # pytest test suite
│   ├── alembic/               # Database migrations
│   ├── scripts/               # Utility scripts
│   └── pyproject.toml
├── platform/                  # NestJS API platform
│   ├── src/
│   │   ├── main.ts
│   │   ├── app.module.ts
│   │   ├── entities/          # TypeORM entities (shared)
│   │   ├── auth/              # JWT authentication
│   │   ├── devices/           # Device management
│   │   ├── telemetry/         # Telemetry data
│   │   ├── vehicles/          # Vehicle management
│   │   ├── operations/        # Mining operations
│   │   ├── geofences/         # Geofence management
│   │   ├── alert-rules/       # Alert configuration
│   │   ├── alert-engine/      # Alert processing
│   │   ├── alert-events/      # Alert event handling
│   │   ├── alert-notifications/ # Alert delivery
│   │   ├── tenants/           # Multi-tenant management
│   │   ├── users/             # User management
│   │   ├── admin/             # Admin endpoints
│   │   ├── dashboard/         # Dashboard aggregations
│   │   ├── trips/             # Trip detection/tracking
│   │   ├── graphql/           # GraphQL config, dataloaders
│   │   ├── websocket/         # WebSocket gateway
│   │   ├── health/            # Health check endpoint
│   │   ├── common/            # Shared guards, decorators, pipes
│   │   ├── migrations/        # TypeORM migrations
│   │   └── types/             # TypeScript type definitions
│   └── test/                  # Jest test suite, load tests
├── web/                       # Next.js web dashboard
│   ├── app/                   # App Router pages
│   │   ├── admin/             # Admin panel pages
│   │   ├── alerts/            # Alert management pages
│   │   ├── dashboard/         # Dashboard views
│   │   ├── geofences/         # Geofence management
│   │   └── settings/          # Settings pages
│   ├── components/ui/         # Shared UI components
│   ├── src/generated/         # GraphQL codegen output
│   ├── cypress/               # E2E test suite
│   └── lib/                   # Shared utilities
├── shared-types/              # Cross-service TypeScript types
├── src/                       # Legacy/shared protocol code
│   ├── database/
│   ├── protocol/
│   ├── server/
│   └── utils/
├── scripts/                   # DevOps and utility scripts
├── nginx/                     # Nginx reverse proxy config
├── alembic/                   # Root-level Alembic config
├── docker-compose.yml         # Full stack orchestration
├── docker-compose.override.yml
├── pnpm-workspace.yaml        # Monorepo workspace config
└── package.json               # Root monorepo package
```

## COMMON COMMANDS

### Development
```bash
docker compose up -d                    # Start all services
docker compose up -d minefy-tcp-db redis  # Start only DB and Redis
cd platform && npm run start:dev        # Run platform in dev mode
cd web && npm run dev                   # Run web dashboard in dev mode
cd ingestor && python -m src.main       # Run ingestor locally
```

### Testing
```bash
cd ingestor && python -m pytest tests/ -v           # Ingestor tests
cd platform && npx jest                              # Platform tests
cd web && npx cypress run                            # Web E2E tests
cd web && npx cypress open                           # Cypress interactive
pnpm -r test                                         # All tests
```

### Building
```bash
cd platform && npx tsc -p tsconfig.build.json       # Build platform
cd web && npm run build                              # Build web
pnpm -r build                                        # Build all packages
docker compose build                                 # Build Docker images
```

### Linting & Type Checking
```bash
cd platform && npx eslint "{src,test}/**/*.ts" --fix  # Lint platform
cd platform && npx tsc --noEmit                       # Type check platform
cd web && npx next lint                               # Lint web
cd web && npx tsc --noEmit                            # Type check web
```

### Database
```bash
cd ingestor && alembic revision --autogenerate -m "description"  # Create migration
cd ingestor && alembic upgrade head                              # Apply migrations
cd platform && npx typeorm migration:generate -d src/datasource.ts src/migrations/MigrationName  # Platform migration
```

### Code Generation
```bash
cd web && npm run generate:types        # Generate GraphQL types from schema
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
| Test files (Python) | `test_*.py` | `test_packet_parser.py` |
| Test files (TS) | `*.spec.ts` | `devices.service.spec.ts` |

## ENVIRONMENT VARIABLES

See `.env.example` for the full list. Key variables:

| Variable | Description | Default |
|---|---|---|
| `DB_HOST` | PostgreSQL host | `minefy-tcp-db` |
| `DB_PORT` | PostgreSQL port | `5432` |
| `DB_NAME` | Database name | `minefy_tcp` |
| `DB_USER` | Database user | `minefy` |
| `DB_PASSWORD` | Database password | _(change in prod)_ |
| `TCP_PORT` | Ingestor TCP listen port | `9281` |
| `PLATFORM_PORT` | Platform API port | `3000` |
| `WEB_PORT` | Web dashboard port | `3001` |
| `REDIS_URL` | Redis connection URL | `redis://redis:6379/0` |
| `JWT_SECRET` | JWT signing secret | _(change in prod)_ |
| `JWT_REFRESH_SECRET` | JWT refresh token secret | _(change in prod)_ |
| `LOG_LEVEL` | Ingestor log level | `INFO` |
| `CORS_ORIGINS` | Allowed CORS origins | `http://localhost:3001` |
| `TZ` | Timezone | `America/Sao_Paulo` |

## MCP CONTEXT USAGE

Use the MCP context server to track and query code insights:

- `get_symbol_context(symbolName)` — retrieve context about a code symbol (class, function, entity)
- `add_observation(symbolName, "insight")` — record an insight about a symbol for future reference
- `get_project_summary()` — get a high-level overview of tracked symbols and observations
