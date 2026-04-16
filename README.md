# Minefy TCP Fleet Management Platform

[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-blue.svg)](https://www.typescriptlang.org/)
[![Python](https://img.shields.io/badge/Python-3.12-blue.svg)](https://www.python.org/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16%2BPostGIS-blue.svg)](https://www.postgresql.org/)
[![Docker](https://img.shields.io/badge/Docker-Compose-blue.svg)](https://www.docker.com/)
[![AI-Built](https://img.shields.io/badge/AI--Built-90%25%20autonomous-blueviolet.svg)](#-built-with-openclaw)

**Fleet telemetry platform for multi-site operations (mining, logistics, distribution).** Ingests real-time GPS/CAN data from GalileoSky tracking devices over TCP, persists into PostgreSQL + PostGIS, exposes a multi-tenant GraphQL API (NestJS), and serves a real-time dashboard (Next.js 14) with maps, geofences, alerts, and telemetry replay.

> **Monorepo layout**: four workspaces — `ingestor/` (Python 3.12 async TCP server), `platform/` (NestJS + GraphQL API), `web/` (Next.js 14 dashboard), `shared-types/` (cross-service TS types). See [docs/adr/](docs/adr/) for design rationale and [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for a reviewer tour.

### Built with OpenClaw

**~90% of this codebase was written by autonomous AI agents.** The project was developed using [OpenClaw](https://github.com/wjjunior/openclaw), a framework for orchestrating specialized AI agents that own the full software lifecycle — from specification and Jira ticket management through implementation, code review, and deployment:

| Layer | What the agents do | Tools |
|---|---|---|
| **Specification & planning** | Break features into tickets, write acceptance criteria, design ADRs | OpenClaw planner agents |
| **Jira & task control** | Create, update, and close Jira tickets; enforce the ticket → branch → PR flow | OpenClaw Jira integration |
| **Implementation** | Per-service specialist agents (protocol parser, ingestor, platform API, web dashboard, QA) write code with TDD and run quality gates before handing off | **Claude Code** + **Kimi CLI** |
| **Code review** | Automated review against the project's coding standards, cross-service contract checks, and the routing table in `CLAUDE.md` | OpenClaw reviewer agents |
| **Deploy & ops** | Build, push, and deploy via CI/CD; post-deploy health checks; infrastructure configuration | OpenClaw deploy agents |
| **Orchestration** | Every command above is dispatched and monitored from a single **Telegram** chat — the human operator steers the agents, approves PRs, and makes architectural calls without touching an IDE | Telegram ↔ OpenClaw bridge |

The `CLAUDE.md` file at the repo root, the agent and skill definitions under `.claude/` (gitignored, developer-machine only), and the ADRs under `docs/adr/` are artifacts of this harness. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for a walkthrough of the system itself.

---

## 📋 Overview

### What is Minefy?

Minefy is a fleet tracking and telemetry management platform designed for companies that run multiple geographically distributed sites. The system addresses:

- **Lack of visibility** across geographically distributed fleets
- **No real-time vehicle monitoring**
- **No automated alerting** (speed, geofence, fuel, temperature, etc.)
- **Manual, painful operational reporting**
- **The need to isolate data between multiple tenants** (multi-tenancy)

### High-Level Architecture

```
  GalileoSky devices (GPS + CAN bus)
             │  TCP :9281 — GalileoSky binary protocol
             ▼
  ┌──────────────────────────┐       ┌──────────────────────────┐
  │  INGESTOR  (Python 3.12) │       │  PostgreSQL 16 + PostGIS │
  │  • asyncio TCP server    │◀─────▶│  • Multi-tenant schema   │
  │  • GalileoSky parser     │       │  • Geography columns     │
  │  • CRC-16 Modbus         │       │  • Alembic migrations    │
  │  • Async batch writer    │       └──────────────────────────┘
  │  • Auto device registry  │                     ▲
  │  • Redis event publisher │                     │
  └──────────┬───────────────┘                     │
             │                                     │
             ▼  Redis pub/sub                      │
  ┌──────────────────────────┐                     │
  │  Redis 7                 │                     │
  │  • telemetry:received    │                     │
  │  • device:connected      │                     │
  │  • device:disconnected   │                     │
  └──────────┬───────────────┘                     │
             │                                     │
             ▼                                     │
  ┌──────────────────────────┐                     │
  │  PLATFORM  (NestJS 10)   │─────────────────────┘
  │  • GraphQL (Apollo)      │
  │  • JWT auth + refresh    │
  │  • Multi-tenant context  │    ┌─────────────────────────┐
  │  • RBAC + row-level scope│◀──▶│  WEB  (Next.js 14)      │
  │  • Bull queues           │    │  • App Router, SSR/CSR  │
  │  • WebSocket gateway     │    │  • Apollo Client        │
  │  • Alert engine          │    │  • Leaflet + Recharts   │
  └──────────────────────────┘    │  • Cypress E2E          │
                                  └─────────────────────────┘
```

---

## ✨ Features

### Ingestor — `ingestor/` (Python 3.12, asyncio)

- Asyncio TCP server with per-connection backpressure and CRC-16 Modbus validation
- GalileoSky parser covering **162 standard + 203 extended tags**, main packet `0x01` and compressed packet `0x08`, with bitmask and list catalog formats
- **Per-device tag auto-calibration** — variable-size tags (e.g. `0x5B` Refrigeration, 6 vs 7 bytes) are probed against extended-header alignment, so the parser adapts to heterogeneous firmware without config files
- Hardened defensive parsing: garbage IMEI rejection, dateTime sanity bounds, int32 overflow guards, padding/ghost-record filtering (see parser hardening campaign in `git log --grep="fix(parser)"`)
- Async batch writer over SQLAlchemy + asyncpg with bulk inserts and connection-level device cache
- Redis publisher with circuit-breaker for `telemetry:received`, `device:connected`, `device:disconnected`
- Structured JSON logging with DB-backed log handler for audit trails
- Alembic migrations (multi-tenant schema, PostGIS-aware)

### Platform — `platform/` (NestJS 10, TypeScript)

- **GraphQL-first API** (Apollo Server, code-first schema, DataLoaders for N+1 protection, complexity + error-metrics plugins)
- JWT auth with 15 min access + 7 day refresh token rotation, bcrypt password hashing
- **Multi-tenant isolation** via `TenantContext` (`AsyncLocalStorage`) + `TenantInterceptor`; every query is scoped by `tenantId`, no manual plumbing
- RBAC with five roles (`super_admin`, `owner`, `admin`, `operator`, `viewer`), route-level `RolesGuard` and per-operation `OperationGuard`
- TypeORM entities for the full domain (Tenant, Contract, User, Operation, Device, Vehicle, Telemetry, Geofence, AlertRule, AlertEvent, AlertNotification, Trip, ConnectionLog)
- **Alert engine** with Bull queues: condition evaluator, event dispatcher, notification delivery, cooldown management
- WebSocket gateway for real-time telemetry push to the dashboard
- Global exception filter + structured logger — stack traces are stripped in production
- Health check endpoint, `@nestjs/throttler`-based rate limiting, CORS allowlist from env

### Web — `web/` (Next.js 14, React 18)

- App Router with proper server/client component split
- Apollo Client with request-queued token refresh (prevents refresh stampede)
- Leaflet real-time map with viewport culling and priority rendering for large geofence sets
- Recharts-based telemetry dashboards (speed, temperature, RPM, fuel), live subscription + historical replay
- GraphQL codegen for typed operations (`web/src/generated/`)
- Geofence editor (polygon, rectangle, circle) with Cypress E2E coverage
- RBAC-aware UI guards (`PermissionGuard` HOC)
- Cypress E2E suite covering geofences, dashboard, users, alert rules, and performance benchmarks

### Infrastructure & CI

- `docker-compose.yml` with health checks, resource limits, log rotation, and fail-fast JWT requirement
- Nginx reverse proxy for path-based routing in production
- GitHub Actions: build-and-test for all three services, Trivy security scan, multi-arch Docker builds, staged deploy
- Alembic + TypeORM migrations, both versioned and runnable from CI

---

## 🗂️ Project Layout

```
minefy-tcp/
├── README.md                   # You are here
├── LICENSE                     # MIT
├── CONTRIBUTING.md              # Branch strategy, commit convention, PR flow
├── CHANGELOG.md                # Release history
├── CLAUDE.md                   # AI-assisted dev harness config (opt-in)
├── docker-compose.yml          # Full-stack orchestration (fail-fast on secrets)
├── docker-compose.override.yml # Dev-only tooling (hot reload, mailpit, pgadmin)
├── .env.example                # Environment template
├── pnpm-workspace.yaml         # Monorepo workspaces (platform, web, shared-types)
├── pnpm-lock.yaml              # Authoritative lockfile (single package manager)
│
├── docs/
│   ├── ARCHITECTURE.md         # Reviewer walkthrough — start here
│   ├── adr/                    # Architectural Decision Records
│   ├── galileosky-protocol.md  # Protocol spec (source of truth)
│   ├── galileosky-protocol.pdf # Vendor PDF reference
│   └── tech-specs/             # Per-feature design notes
│
├── ingestor/                   # Python 3.12 async TCP ingestor
│   ├── src/
│   │   ├── main.py             # Entry point, signal handling, graceful shutdown
│   │   ├── config.py           # Env-driven configuration
│   │   ├── server/             # TCP server + per-connection handler
│   │   ├── protocol/           # GalileoSky parser (tags, extended tags, CRC, packet decoder)
│   │   ├── database/           # SQLAlchemy async engine, batch writer, models
│   │   ├── state/              # Device connection state & registry
│   │   ├── pubsub/             # Redis publisher with circuit breaker
│   │   ├── validation/         # Cross-source validation helpers
│   │   └── utils/              # Structured logging, DB log handler
│   ├── tests/                  # pytest suite (parser + non-parser)
│   ├── alembic/                # Schema migrations
│   ├── scripts/                # Operational scripts (simulate_device, seed, reparse, etc.)
│   ├── pyproject.toml
│   └── Dockerfile
│
├── platform/                   # NestJS 10 API
│   ├── src/
│   │   ├── main.ts             # Bootstrap + global filters/pipes
│   │   ├── app.module.ts
│   │   ├── auth/               # JWT strategy, refresh rotation
│   │   ├── common/             # Tenant context, RBAC guards, interceptors
│   │   ├── graphql/            # Apollo config, dataloaders, plugins
│   │   ├── entities/           # Shared TypeORM entities
│   │   ├── devices/            # Device CRUD + lifecycle
│   │   ├── telemetry/          # Telemetry queries and aggregation
│   │   ├── vehicles/           # Vehicle management
│   │   ├── operations/         # Mining operations
│   │   ├── geofences/          # Geofence editor + in/out detection
│   │   ├── alert-rules/        # Alert rule CRUD
│   │   ├── alert-engine/       # Rule evaluator, Bull queues
│   │   ├── alert-events/       # Event dispatching
│   │   ├── alert-notifications/# Notification delivery (email, WS)
│   │   ├── dashboard/          # Aggregated KPIs for the dashboard
│   │   ├── trips/              # Trip detection & replay
│   │   ├── tenants/            # Multi-tenant management
│   │   ├── users/              # User management
│   │   ├── admin/              # Super-admin cross-tenant operations
│   │   ├── websocket/          # WS gateway for realtime telemetry
│   │   ├── health/             # Liveness + readiness
│   │   └── migrations/         # TypeORM migrations
│   ├── test/                   # Jest unit + integration
│   └── Dockerfile
│
├── web/                        # Next.js 14 dashboard
│   ├── app/                    # App Router pages (dashboard, admin, alerts, geofences)
│   ├── components/             # Shared UI primitives
│   ├── src/generated/          # GraphQL codegen output
│   ├── cypress/                # E2E suite
│   ├── codegen.ts              # GraphQL codegen config
│   └── Dockerfile
│
├── shared-types/               # Cross-service TypeScript type package
│
├── scripts/                    # Monorepo-level scripts (db-setup, backup, deploy)
└── .github/workflows/          # CI/CD (build-and-test, deploy)
```

---

## 🚀 Getting Started

### Prerequisites

- **Docker** >= 20.10
- **Docker Compose** >= 2.0
- (Optional) **Python 3.12+** for local ingestor development
- (Optional) **Node.js >= 22** + **pnpm** for local platform/web development

### Quick start

```bash
# 1. Clone the repository
git clone https://github.com/wjjunior/minefy-tcp.git
cd minefy-tcp

# 2. Run the automated setup
./setup.sh
```

`setup.sh` will:

1. Check that Docker and Docker Compose are available
2. Seed `.env` from `.env.example`
3. Pull base images
4. Build every service
5. Start containers with health checks
6. Wait until the stack is healthy
7. Run migrations

### Services

Once the stack is up, the following endpoints are available:

| Service | URL / Port | Purpose |
|---|---|---|
| **TCP Ingestor** | `tcp://localhost:9281` | GalileoSky device endpoint |
| **Platform API** | `http://localhost:3000/graphql` | GraphQL playground (dev) |
| **Health check** | `http://localhost:3000/health` | Liveness probe |
| **Web dashboard** | `http://localhost:3001` | Next.js app (maps, alerts, telemetry) |
| **PostgreSQL** | `localhost:5433` | Host access (container exposes 5432) |
| **Redis** | `localhost:6379` | Pub/sub + cache |

---

## ⚙️ Environment Variables

### The `.env` file

`setup.sh` copies `.env` from `.env.example`. The important knobs:

```bash
# ────────────────────────────────────────
# Database
# ────────────────────────────────────────
DB_NAME=minefy_tcp
DB_USER=minefy
DB_PASSWORD=CHANGE_ME_USE_A_STRONG_PASSWORD  # ⚠️ change in production
DB_HOST=minefy-tcp-db                        # docker-compose service name
DB_PORT=5432                                 # internal port
DB_EXTERNAL_PORT=5433                        # host-exposed port

# ────────────────────────────────────────
# TCP Server (Ingestor)
# ────────────────────────────────────────
TCP_PORT=9281
LOG_LEVEL=INFO

# ────────────────────────────────────────
# Redis
# ────────────────────────────────────────
REDIS_URL=redis://redis:6379/0

# ────────────────────────────────────────
# Platform (NestJS API)
# ────────────────────────────────────────
JWT_SECRET=CHANGE_ME_JWT_SECRET              # ⚠️ required — compose fails without it
JWT_REFRESH_SECRET=CHANGE_ME_REFRESH_SECRET  # ⚠️ required — compose fails without it
JWT_EXPIRATION=15m
JWT_REFRESH_EXPIRATION=7d
PLATFORM_PORT=3000

# ────────────────────────────────────────
# Web (Next.js dashboard)
# ────────────────────────────────────────
WEB_PORT=3001
NEXT_PUBLIC_API_URL=http://localhost:3000    # exposed to the browser — set per env

# ────────────────────────────────────────
# Timezone
# ────────────────────────────────────────
TZ=America/Sao_Paulo
```

### ⚠️ Production-critical settings

| Variable | Development | Production |
|---|---|---|
| `DB_PASSWORD` | `minefy_secret` | **Strong generated password** |
| `JWT_SECRET` | `CHANGE_ME_JWT_SECRET` | **`openssl rand -base64 32`** |
| `JWT_REFRESH_SECRET` | `CHANGE_ME_REFRESH_SECRET` | **`openssl rand -base64 32`** |
| `NEXT_PUBLIC_API_URL` | `http://localhost:3000` | **Public API URL** (e.g. `https://api.minefy.example`) |

**Generate strong secrets:**

```bash
openssl rand -base64 32
```

Both JWT secrets are required — `docker-compose.yml` uses the `${VAR:?}` fail-fast form, so a missing secret aborts startup instead of silently booting with placeholders.

---

## 🧪 Simulating a Device

Use the GalileoSky device simulator to drive real binary packets into the ingestor — useful for local dev and parser regression work:

```bash
cd ingestor
python scripts/simulate_device.py --imei 867959035419043 --count 10 --interval 1
```

**Flags:**

- `--host` — ingestor host (default `localhost`)
- `--port` — ingestor TCP port (default `9281`)
- `--imei` — 15-digit device IMEI
- `--count` — number of packets to send
- `--interval` — delay between packets (seconds)

**Inspect logs:**

```bash
# Ingestor logs
docker-compose logs -f minefy-tcp

# Platform logs
docker-compose logs -f platform
```

---

## 🛠️ Development

### Running services locally

#### Ingestor (Python)

```bash
cd ingestor

# Create a virtualenv
python3.12 -m venv .venv
source .venv/bin/activate        # Linux/macOS
# or
.venv\Scripts\activate           # Windows

# Install dependencies
pip install -e ".[dev]"

# Run the server
python -m src.main
```

#### Platform (NestJS)

```bash
cd platform

# Install dependencies
npm install

# Dev mode (hot reload)
npm run start:dev

# Build for production
npm run build

# Run the production build
npm run start:prod
```

#### Web (Next.js)

```bash
cd web

# Install dependencies
npm install

# Dev server with hot reload
npm run dev

# Production build
npm run build

# Regenerate typed GraphQL operations
npm run generate:types
```

### Migrations

#### Ingestor (Alembic)

```bash
cd ingestor

# Create a new migration from model diffs
alembic revision --autogenerate -m "description"

# Apply pending migrations
alembic upgrade head

# Revert the most recent migration
alembic downgrade -1
```

#### Platform (TypeORM)

```bash
cd platform

# Generate a migration from entity diffs
npx typeorm migration:generate -d src/datasource.ts src/migrations/<Name>

# Apply migrations
npx typeorm migration:run -d src/datasource.ts

# Revert the last one
npx typeorm migration:revert -d src/datasource.ts
```

Platform migrations live in `platform/src/migrations/` and run with `synchronize: false` in every environment — schema changes are always explicit and reviewable.

### Docker-based development

Use `docker-compose.override.yml` for hot-reload development:

```bash
# Start the stack in dev mode
docker-compose up -d

# Bring up optional dev tools
docker-compose --profile dev-tools up -d mailpit pgadmin redis-commander
```

**Optional dev tools:**

- **Mailpit** — http://localhost:8025 (local email testing)
- **PGAdmin** — http://localhost:5050 (PostgreSQL admin UI)
- **Redis Commander** — http://localhost:8081 (Redis admin UI)

### Rebuilding services

```bash
# Rebuild everything after code changes
docker-compose up -d --build

# Rebuild a single service
docker-compose up -d --build minefy-tcp
docker-compose up -d --build platform
docker-compose up -d --build web
```

### Logs

```bash
# Tail every service
docker-compose logs -f

# Tail a single service
docker-compose logs -f minefy-tcp
docker-compose logs -f platform
docker-compose logs -f minefy-tcp-db

# Last 100 lines
docker-compose logs --tail=100
```

---

## 📊 Database

### Simplified entity diagram

```
Tenant
  ├──< Contract (1:N)
  ├──< Operation (1:N)
  │     ├──< Vehicle (1:N)
  │     ├──< Geofence (1:N)
  │     └──< AlertRule (1:N)
  ├──< User (1:N)
  │     └──< user_operations (N:N with Operation)
  └──< Device (1:N)
        ├──< Telemetry (1:N)
        └──< ConnectionLog (1:N)
```

### Accessing the database

```bash
# Through docker-compose
docker-compose exec minefy-tcp-db psql -U minefy -d minefy_tcp

# From the host (exposed on 5433)
psql -h localhost -p 5433 -U minefy -d minefy_tcp
```

### Useful queries

```sql
-- List tenants
SELECT id, name, status FROM tenants;

-- List devices
SELECT id, imei, registration_status, last_seen FROM devices;

-- Last 10 telemetry records
SELECT device_id, recorded_at, latitude, longitude, speed
FROM telemetry
ORDER BY recorded_at DESC
LIMIT 10;

-- Devices currently online (last telemetry within 5 minutes)
SELECT d.imei, d.last_seen, t.name AS tenant
FROM devices d
JOIN tenants t ON d.tenant_id = t.id
WHERE d.last_seen > NOW() - INTERVAL '5 minutes';
```

---

## 🔐 API

The platform exposes a **GraphQL-first API** at `/graphql`, with a small set of REST endpoints reserved for auth bootstrap (`/auth/login`, `/auth/refresh`) and health checks (`/health`). Every GraphQL query, mutation, and subscription is scoped to the caller's tenant via `TenantContext` — there is no manual `tenantId` plumbing in resolvers.

### Auth flow

```http
POST /auth/login       → { accessToken, refreshToken, user }
POST /auth/refresh     → { accessToken, refreshToken }    (rotates refresh)
```

Subsequent GraphQL calls include the access token:

```http
POST /graphql
Authorization: Bearer <accessToken>
```

Access tokens expire in 15 minutes, refresh tokens in 7 days. The web client queues concurrent requests during refresh (see `web/app/lib/apollo-client.ts`).

### Roles & guards

| Role | Scope | Typical permissions |
|---|---|---|
| `super_admin` | Cross-tenant | Platform-wide admin, tenant provisioning |
| `owner` | Single tenant | All resources, billing, user management |
| `admin` | Single tenant | All resources, alert and user configuration |
| `operator` | Operation-scoped | Respond to alerts, operate selected sites |
| `viewer` | Operation-scoped | Read-only on selected sites |

Enforced via `RolesGuard` (route-level) and `OperationGuard` (resource-level); permissions are declarative in `platform/src/common/rbac/permissions.ts`.

### GraphQL operations

The platform schema is code-first and generated from NestJS resolvers. To explore:

```bash
# Dev: open the GraphQL playground
open http://localhost:3000/graphql

# Regenerate typed operations for the web client
cd web && npm run generate:types
```

Key resolvers live under `platform/src/{devices,telemetry,vehicles,operations,geofences,alert-rules,trips,dashboard}/`. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for a deeper walkthrough.

---

## 🚢 Deployment

See the [full deployment guide](docs/DEPLOY.md) for a step-by-step walkthrough.

### Production quick start

```bash
# 1. Clone the repository
git clone https://github.com/wjjunior/minefy-tcp.git
cd minefy-tcp

# 2. Configure the environment
cp .env.example .env
# Edit .env: set strong DB_PASSWORD and generate JWT secrets

# 3. Initialize the database
./scripts/db-setup.sh -e production --skip-seed

# 4. Start every service
docker-compose up -d

# 5. Verify health
docker-compose ps
curl http://localhost:3000/health
```

### Helpful commands

```bash
# Back up the database
./scripts/db-backup.sh backup

# List backups
./scripts/db-backup.sh list

# Restore a backup
./scripts/db-backup.sh restore -f backup-20250101_120000.sql.gz

# Full reset (⚠️ destroys data)
./reset.sh --full --force
```

### CI/CD

The repository ships GitHub Actions for automated deployment:

1. **Staging** — deployed automatically on every merge to `main`
2. **Production** — deployed on version tags (`v*`) or via `workflow_dispatch`

Configure these secrets in the GitHub repository settings:

- `STAGING_SSH_KEY` / `STAGING_HOST` / `STAGING_USER`
- `PRODUCTION_SSH_KEY` / `PRODUCTION_HOST` / `PRODUCTION_USER`
- `SLACK_WEBHOOK_URL` (optional, for deploy notifications)

### Production checklist

#### 🔒 Security

- [x] **JWT secrets:** strong secrets generated with `openssl rand -base64 32`
- [x] **Database password:** strong, never the default
- [ ] **HTTPS/TLS:** reverse proxy (Nginx/Traefik) with a valid certificate
- [ ] **Firewall:** do not expose PostgreSQL (5432) or Redis (6379) publicly
- [ ] **CORS:** restrict `CORS_ORIGINS` to the actual frontend domains
- [ ] **Rate limiting:** already wired via `@nestjs/throttler`, confirm thresholds match traffic

#### 💾 Backups

```bash
# Back up PostgreSQL
docker-compose exec minefy-tcp-db pg_dump -U minefy minefy_tcp \
  > backup_$(date +%Y%m%d_%H%M%S).sql

# Restore
docker-compose exec -T minefy-tcp-db psql -U minefy -d minefy_tcp \
  < backup_20260225_123456.sql
```

#### 📈 Observability

- [ ] **Logs:** ship structured logs to a central sink (ELK, Datadog, Loki, etc.)
- [ ] **Metrics:** Prometheus + Grafana for process-level metrics
- [ ] **Alerts:** monitor the `/health` endpoint and page on failures
- [ ] **External uptime:** UptimeRobot, Pingdom, or similar

---

## 🔧 Troubleshooting

### Device cannot connect

1. **Check the ingestor logs:**

   ```bash
   docker-compose logs -f minefy-tcp
   ```

2. **Check the TCP port is reachable:**

   ```bash
   # Linux / macOS
   nc -zv localhost 9281

   # Expected: Connection to localhost 9281 port [tcp/*] succeeded!
   ```

3. **Check the device configuration:**
   - Server hostname / IP is correct
   - Port is `9281` (or the configured value)
   - APN is configured properly (when running over cellular)

### Telemetry is not landing in the database

1. **Check that the device is registered:**

   ```sql
   SELECT * FROM devices WHERE imei = '353451234567890';
   ```

2. **Check the latest telemetry rows:**

   ```sql
   SELECT * FROM telemetry
   WHERE device_id = (SELECT id FROM devices WHERE imei = '353451234567890')
   ORDER BY recorded_at DESC
   LIMIT 10;
   ```

3. **Check the ingestor logs** for parser or CRC errors.

### Platform API will not start

1. **Confirm PostgreSQL is healthy:**

   ```bash
   docker-compose ps minefy-tcp-db
   ```

2. **Inspect the platform's environment:**

   ```bash
   docker-compose exec platform env | grep -E 'DB_|JWT_'
   ```

3. **Check migration state:**

   ```bash
   cd ingestor
   alembic current
   ```

### Full reset

**⚠️ This destroys every piece of data on the local stack.**

```bash
./reset.sh
```

The script:

1. Stops every container
2. Removes containers, volumes, and local images
3. Asks for confirmation before destructive operations

---

## 🗺️ Roadmap

### ✅ Shipped

- Ingestor: GalileoSky parser (Main + Compressed packets, 162 std + 203 ext tags), per-device tag auto-calibration, async batch writer, Alembic migrations, Redis event publisher with circuit breaker, structured JSON logging with DB audit trail
- Platform: GraphQL-first API with Apollo, JWT auth with refresh rotation, multi-tenant isolation via `AsyncLocalStorage`, RBAC with 5 roles + operation-scoped guards, DataLoaders for N+1 protection, Bull-backed alert engine, WebSocket gateway, global exception filter, TypeORM migrations
- Web: Next.js 14 App Router dashboard, Apollo Client with request-queued refresh, Leaflet real-time map with viewport culling, geofence editor (polygon/rect/circle), telemetry replay + live charts, Cypress E2E suite
- Infra: docker-compose with health checks + fail-fast secrets, Nginx reverse proxy, GitHub Actions CI (build/test/security scan), multi-arch Docker builds

### 🚧 In flight

- [ ] Telemetry retention purge (daily job) — design in `docs/plans/`
- [ ] Report exports (CSV/PDF) for distance travelled, alerts by type/vehicle/period
- [ ] Driver module (driver ↔ vehicle assignments, behavior scoring)
- [ ] OpenTelemetry traces across ingestor → platform → web

### 🔮 Backlog

- [ ] Push notifications (FCM) and mobile PWA / React Native shell
- [ ] Grafana datasource for ops dashboards
- [ ] Public REST gateway in front of GraphQL for external integrations
- [ ] Internationalization (pt-BR / en-US)

---

## 🤝 Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for branch naming, commit convention, and the pull-request flow. Short version:

- Branch off `main`: `git checkout -b feature/<ticket>-short-description`
- Conventional Commits (`feat(scope): …`, `fix(scope): …`, `docs(scope): …`)
- Open a PR, wait for CI to go green, request review, merge once approved

---

## 📝 License

Released under the [MIT License](LICENSE) © 2026 Wagner Junior.

---

## 📚 Further reading

- **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)** — Reviewer walkthrough with end-to-end request flow, "read these files first" list, and file map per service
- **[docs/adr/](docs/adr/)** — Architectural Decision Records (monorepo layout, multi-tenancy, parser calibration, GraphQL-first API, batch writer)
- **[docs/GRIMOIRE.md](docs/GRIMOIRE.md)** — Full product specification (requirements, user journeys, roadmap)
- **[docs/tech-specs/](docs/tech-specs/)** — Per-feature design notes
- **[SECURITY.md](SECURITY.md)** — Security policy and private disclosure channel

---

## 💬 Support

Open an issue for technical questions or bug reports.

**Maintainer:** Wagner Junior
