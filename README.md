# Minefy TCP Fleet Management Platform

[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-blue.svg)](https://www.typescriptlang.org/)
[![Python](https://img.shields.io/badge/Python-3.12-blue.svg)](https://www.python.org/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16%2BPostGIS-blue.svg)](https://www.postgresql.org/)
[![Docker](https://img.shields.io/badge/Docker-Compose-blue.svg)](https://www.docker.com/)

**Fleet telemetry platform for multi-site operations (mining, logistics, distribution).** Ingests real-time GPS/CAN data from GalileoSky tracking devices over TCP, persists into PostgreSQL + PostGIS, exposes a multi-tenant GraphQL API (NestJS), and serves a real-time dashboard (Next.js 14) with maps, geofences, alerts, and telemetry replay.

> **Monorepo layout**: four workspaces — `ingestor/` (Python 3.12 async TCP server), `platform/` (NestJS + GraphQL API), `web/` (Next.js 14 dashboard), `shared-types/` (cross-service TS types). See [docs/adr/](docs/adr/) for design rationale and [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for a reviewer tour.

---

## 📋 Visão Geral

### O que é o Minefy?

Minefy é uma plataforma de rastreamento de frotas e gestão de telemetria veicular projetada para empresas que operam múltiplas locações geográficas. O sistema resolve os seguintes problemas:

- **Falta de visibilidade** sobre frotas distribuídas geograficamente
- **Impossibilidade de monitorar veículos em tempo real**
- **Ausência de alertas automáticos** (velocidade, geocerca, combustível, etc.)
- **Dificuldade de gerar relatórios operacionais** de frota
- **Necessidade de segregar dados** entre múltiplas empresas (multi-tenant)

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

- **GraphQL-first API** (Apollo Server, code-first schema, dataloaders for N+1 protection, complexity + error-metrics plugins)
- JWT auth with 15 min access + 7 day refresh token rotation, bcrypt password hashing
- **Multi-tenant isolation** via `TenantContext` (`AsyncLocalStorage`) + `TenantInterceptor`; every query is scoped by `tenantId`, no manual plumbing
- RBAC with five roles (`super_admin`, `owner`, `admin`, `operator`, `viewer`), route-level `RolesGuard` and per-operation `OperationGuard`
- TypeORM entities for the full domain (Tenant, Contract, User, Operation, Device, Vehicle, Telemetry, Geofence, AlertRule, AlertEvent, AlertNotification, Trip, ConnectionLog)
- **Alert engine** with Bull queues: condition evaluator, event dispatcher, notification delivery, cooldown management
- WebSocket gateway for real-time telemetry push to the dashboard
- Global exception filter + structured logger — stack traces are stripped in production
- Health check endpoint, `/throttler`-based rate limiting, CORS allowlist from env

### Web — `web/` (Next.js 14, React 18)

- App Router with proper server/client component split
- Apollo Client with request-queued token refresh (prevents refresh stampede)
- Leaflet real-time map with viewport culling and priority rendering for large geofence sets
- Recharts-based telemetry dashboards (speed, temperature, RPM, fuel), live subscription + historical replay
- GraphQL codegen for typed operations (`web/src/generated/`)
- Geofence editor (polygon, rectangle, circle) with Cypress E2E coverage
- RBAC-aware UI guards (`PermissionGuard` HOC)
- Cypress E2E suite covering geofences, dashboard, users, alert rules, performance benchmarks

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
├── CONTRIBUTING.md             # Branch strategy, commit convention, PR flow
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

## 🚀 Setup & Instalação

### Pré-requisitos

- **Docker** >= 20.10
- **Docker Compose** >= 2.0
- (Opcional) **Python 3.12+** para desenvolvimento local do ingestor

### Instalação Rápida

```bash
# 1. Clone o repositório
git clone https://github.com/wjjunior/minefy-tcp.git
cd minefy-tcp

# 2. Execute o setup automatizado
./setup.sh
```

O script `setup.sh` irá:
1. Verificar dependências (Docker, Docker Compose)
2. Criar arquivo `.env` a partir do `.env.example`
3. Fazer pull das imagens base
4. Construir todos os serviços
5. Iniciar containers com health checks
6. Aguardar até que todos os serviços estejam prontos
7. Executar migrations automaticamente

### Serviços Disponíveis

Após o setup, os seguintes serviços estarão rodando:

| Serviço | URL/Porta | Descrição |
|---------|-----------|-----------|
| **TCP Ingestor** | `tcp://localhost:9281` | GalileoSky device endpoint |
| **Platform API** | `http://localhost:3000/graphql` | GraphQL playground (dev) |
| **Health Check** | `http://localhost:3000/health` | Liveness probe |
| **Web Dashboard** | `http://localhost:3001` | Next.js app (maps, alerts, telemetry) |
| **PostgreSQL** | `localhost:5433` | Local access via host (container exposes 5432) |
| **Redis** | `localhost:6379` | Pub/sub + cache |

---

## ⚙️ Variáveis de Ambiente

### Arquivo `.env`

O `.env` é criado automaticamente pelo `setup.sh` a partir do `.env.example`. Principais variáveis:

```bash
# ────────────────────────────────────────
# Database
# ────────────────────────────────────────
DB_NAME=minefy_tcp
DB_USER=minefy
DB_PASSWORD=CHANGE_ME_USE_A_STRONG_PASSWORD  # ⚠️ MUDE EM PRODUÇÃO!
DB_HOST=minefy-tcp-db                        # Nome do container no docker-compose
DB_PORT=5432                                 # Porta interna
DB_EXTERNAL_PORT=5433                        # Porta exposta no host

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
JWT_SECRET=CHANGE_ME_JWT_SECRET              # ⚠️ MUDE EM PRODUÇÃO!
JWT_REFRESH_SECRET=CHANGE_ME_REFRESH_SECRET # ⚠️ MUDE EM PRODUÇÃO!
JWT_EXPIRATION=15m
JWT_REFRESH_EXPIRATION=7d
PLATFORM_PORT=3000

# ────────────────────────────────────────
# Web (Next.js Dashboard)
# ────────────────────────────────────────
WEB_PORT=3001
NEXT_PUBLIC_API_URL=http://localhost:3000    # ⚠️ URL PÚBLICO em produção!

# ────────────────────────────────────────
# Timezone
# ────────────────────────────────────────
TZ=America/Sao_Paulo
```

### ⚠️ Configurações Críticas de Produção

| Variável | Desenvolvimento | Produção |
|----------|-----------------|----------|
| `DB_PASSWORD` | `minefy_secret` | **Senha forte gerada** |
| `JWT_SECRET` | `CHANGE_ME_JWT_SECRET` | **`openssl rand -base64 32`** |
| `JWT_REFRESH_SECRET` | `CHANGE_ME_REFRESH_SECRET` | **`openssl rand -base64 32`** |
| `NEXT_PUBLIC_API_URL` | `http://localhost:3000` | **URL pública da API** (ex: `https://api.minefy.com`) |

**Gerar secrets seguros:**

```bash
# JWT Secret
openssl rand -base64 32

# JWT Refresh Secret
openssl rand -base64 32
```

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
- `--imei`  — 15-digit device IMEI
- `--count` — number of packets to send
- `--interval` — delay between packets (seconds)

**Verificar logs:**

```bash
# Logs do ingestor
docker-compose logs -f minefy-tcp

# Logs do platform
docker-compose logs -f platform
```

---

## 🛠️ Desenvolvimento

### Rodar Localmente (Modo Dev)

#### Ingestor (Python)

```bash
cd ingestor

# Criar ambiente virtual
python3.12 -m venv venv
source venv/bin/activate  # Linux/Mac
# ou
venv\Scripts\activate     # Windows

# Instalar dependências
pip install -e ".[dev]"

# Rodar servidor
python src/main.py
```

#### Platform (NestJS)

```bash
cd platform

# Instalar dependências
npm install

# Rodar em modo dev (hot reload)
npm run start:dev

# Build para produção
npm run build

# Rodar build
npm run start:prod
```

### Migrations

#### Ingestor (Alembic)

```bash
cd ingestor

# Criar nova migration
alembic revision --autogenerate -m "descrição"

# Aplicar migrations
alembic upgrade head

# Reverter migration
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

Platform migrations live in `platform/src/migrations/` and are run with `synchronize: false` in every environment — schema changes are always explicit and reviewable.

### Desenvolvimento com Docker

Use o `docker-compose.override.yml` para desenvolvimento com hot-reload:

```bash
# Iniciar em modo desenvolvimento (hot reload habilitado)
docker-compose up -d

# Ferramentas adicionais de desenvolvimento
docker-compose --profile dev-tools up -d mailpit pgadmin redis-commander
```

**Ferramentas disponíveis:**
- **Mailpit**: http://localhost:8025 (teste de emails)
- **PGAdmin**: http://localhost:5050 (administração PostgreSQL)
- **Redis Commander**: http://localhost:8081 (administração Redis)

### Rebuild de Serviços

```bash
# Rebuild após mudanças no código
docker-compose up -d --build

# Rebuild de um serviço específico
docker-compose up -d --build minefy-tcp
docker-compose up -d --build platform
```

### Logs

```bash
# Todos os serviços
docker-compose logs -f

# Serviço específico
docker-compose logs -f minefy-tcp
docker-compose logs -f platform
docker-compose logs -f minefy-tcp-db

# Últimas 100 linhas
docker-compose logs --tail=100
```

---

## 📊 Banco de Dados

### Diagrama de Entidades (Resumido)

```
Tenant (Empresa)
  ├──< Contract (1:N)
  ├──< Operation (1:N)
  │     ├──< Vehicle (1:N)
  │     ├──< Geofence (1:N)
  │     └──< AlertRule (1:N)
  ├──< User (1:N)
  │     └──< user_operations (N:N com Operation)
  └──< Device (1:N)
        └──< Telemetry (1:N)
        └──< ConnectionLog (1:N)
```

### Acesso ao Banco

```bash
# Via Docker
docker-compose exec minefy-tcp-db psql -U minefy -d minefy_tcp

# Via host (porta 5433)
psql -h localhost -p 5433 -U minefy -d minefy_tcp
```

### Queries Úteis

```sql
-- Listar tenants
SELECT id, name, status FROM tenants;

-- Listar devices
SELECT id, imei, registration_status, last_seen FROM devices;

-- Últimas 10 telemetrias
SELECT device_id, recorded_at, latitude, longitude, speed 
FROM telemetry 
ORDER BY recorded_at DESC 
LIMIT 10;

-- Devices online (última telemetria < 5min)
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
POST /auth/login            → { accessToken, refreshToken, user }
POST /auth/refresh          → { accessToken, refreshToken }   (rotates refresh)
```

Subsequent GraphQL calls include the access token:

```http
POST /graphql
Authorization: Bearer <accessToken>
```

Access tokens expire in 15 min, refresh tokens in 7 days. The web client queues concurrent requests during refresh (see `web/app/lib/apollo-client.ts`).

### Roles & guards

| Role | Scope | Typical permissions |
|---|---|---|
| `super_admin` | Cross-tenant | Platform-wide admin, tenant provisioning |
| `owner` | Single tenant | All resources, billing, user management |
| `admin` | Single tenant | All resources, alert & user config |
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

## 🚢 Deploy

Veja a [Documentação Completa de Deploy](docs/DEPLOY.md) para instruções detalhadas.

### Quick Start (Produção)

```bash
# 1. Clone o repositório
git clone https://github.com/wjjunior/minefy-tcp.git
cd minefy-tcp

# 2. Configure o ambiente
cp .env.example .env
# Edite .env com senhas fortes e secrets

# 3. Inicialize o banco de dados
./scripts/db-setup.sh -e production --skip-seed

# 4. Inicie todos os serviços
docker-compose up -d

# 5. Verifique a saúde dos serviços
docker-compose ps
curl http://localhost:3000/health
```

### Comandos Úteis

```bash
# Backup do banco
./scripts/db-backup.sh backup

# Listar backups
./scripts/db-backup.sh list

# Restaurar backup
./scripts/db-backup.sh restore -f backup-20250101_120000.sql.gz

# Reset completo (⚠️ perde dados)
./reset.sh --full --force
```

### Deploy via CI/CD

O projeto inclui GitHub Actions para deploy automatizado:

1. **Staging**: Deploy automático a cada push na branch `main`
2. **Production**: Deploy ao criar tags `v*` ou manual via workflow_dispatch

Configure os seguintes secrets no GitHub:
- `STAGING_SSH_KEY` / `STAGING_HOST` / `STAGING_USER`
- `PRODUCTION_SSH_KEY` / `PRODUCTION_HOST` / `PRODUCTION_USER`
- `SLACK_WEBHOOK_URL` (opcional, para notificações)

### Considerações de Produção

#### 🔒 Segurança

- [x] **JWT Secrets:** Usar secrets fortes gerados com `openssl rand -base64 32`
- [x] **Database Password:** Senha forte, nunca usar default
- [ ] **HTTPS/TLS:** Reverse proxy (Nginx/Traefik) com certificado SSL
- [ ] **Firewalls:** Não expor PostgreSQL (5432) e Redis (6379) publicamente
- [ ] **CORS:** Configurar CORS na API para aceitar apenas domínios confiáveis
- [ ] **Rate Limiting:** Configurar throttling na API (já disponível via `@nestjs/throttler`)

#### 💾 Backup

```bash
# Backup do PostgreSQL
docker-compose exec minefy-tcp-db pg_dump -U minefy minefy_tcp > backup_$(date +%Y%m%d_%H%M%S).sql

# Restaurar backup
docker-compose exec -T minefy-tcp-db psql -U minefy -d minefy_tcp < backup_20260225_123456.sql
```

#### 📈 Monitoramento

- [ ] **Logs:** Centralizar logs (ELK Stack, Datadog, etc.)
- [ ] **Métricas:** Prometheus + Grafana
- [ ] **Alertas:** Monitorar health check `/health`
- [ ] **Uptime:** Monitoramento externo (UptimeRobot, Pingdom)

---

## 🔧 Troubleshooting

### Device não conecta

1. **Verificar logs do ingestor:**

   ```bash
   docker-compose logs -f minefy-tcp
   ```

2. **Verificar porta TCP:**

   ```bash
   # Linux/Mac
   nc -zv localhost 9281
   
   # Deve retornar: Connection to localhost 9281 port [tcp/*] succeeded!
   ```

3. **Verificar configuração do device:**
   - Servidor: IP/hostname correto
   - Porta: `9281` (ou valor configurado)
   - APN: Configurado corretamente (se GPRS)

### Telemetria não aparece no banco

1. **Verificar se device está registrado:**

   ```sql
   SELECT * FROM devices WHERE imei = '353451234567890';
   ```

2. **Verificar última telemetria:**

   ```sql
   SELECT * FROM telemetry 
   WHERE device_id = (SELECT id FROM devices WHERE imei = '353451234567890')
   ORDER BY recorded_at DESC 
   LIMIT 10;
   ```

3. **Verificar logs do ingestor** (erros de parse, CRC inválido, etc.)

### Platform API não inicia

1. **Verificar se PostgreSQL está pronto:**

   ```bash
   docker-compose ps minefy-tcp-db
   ```

2. **Verificar variáveis de ambiente:**

   ```bash
   docker-compose exec platform env | grep -E 'DB_|JWT_'
   ```

3. **Verificar migrations:**

   ```bash
   cd ingestor
   alembic current
   ```

### Reset Completo

**⚠️ ATENÇÃO: Isso apaga TODOS os dados!**

```bash
./reset.sh
```

O script irá:
1. Parar todos os containers
2. Remover containers, volumes e imagens locais
3. Solicitar confirmação antes de executar

---

## 🗺️ Roadmap

### ✅ Shipped

- Ingestor: GalileoSky parser (Main + Compressed packets, 162 std + 203 ext tags), per-device tag auto-calibration, async batch writer, Alembic migrations, Redis event publisher with circuit breaker, structured JSON logging with DB audit trail
- Platform: GraphQL-first API with Apollo, JWT auth with refresh rotation, multi-tenant isolation via `AsyncLocalStorage`, RBAC with 5 roles + operation-scoped guards, DataLoaders for N+1 protection, Bull-backed alert engine, WebSocket gateway, global exception filter, TypeORM migrations
- Web: Next.js 14 App Router dashboard, Apollo Client with request-queued refresh, Leaflet real-time map with viewport culling, geofence editor (polygon/rect/circle), telemetry replay + live charts, Cypress E2E suite
- Infra: docker-compose with health checks + fail-fast secrets, Nginx reverse proxy, GitHub Actions CI (build/test/security scan), multi-arch Docker builds

### 🚧 In flight

- [ ] Telemetry retention purge (daily job) — design in `docs/plans/`
- [ ] Report exports (CSV/PDF) for km rolled, alerts by type/vehicle/period
- [ ] Driver module (driver ↔ vehicle assignments, behavior scoring)
- [ ] OpenTelemetry traces across ingestor → platform → web

### 🔮 Backlog

- [ ] Push notifications (FCM) and mobile PWA/React Native shell
- [ ] Grafana datasource for ops dashboards
- [ ] Public REST gateway in front of GraphQL for external integrations
- [ ] i18n (pt-BR / en-US)

---

## 🤝 Contribuindo

### Branch Naming

```
feature/MNY-XXX-description
fix/MNY-XXX-description
docs/MNY-XXX-description
```

Exemplo: `feature/MNY-67-readme-docs`

### Commit Convention

```
feat(scope): description
fix(scope): description
docs(scope): description
refactor(scope): description
test(scope): description
chore(scope): description
```

Exemplo: `feat(ingestor): add compressed packet support`

### Pull Request Process

1. Criar branch a partir de `main`: `git checkout -b feature/MNY-XXX-description`
2. Implementar mudanças
3. Commit com mensagens claras
4. Abrir Pull Request linkando o ticket Jira (ex: `Closes MNY-67`)
5. Aguardar code review
6. Merge após aprovação

---

## 📝 License

Released under the [MIT License](LICENSE) © 2026 Wagner Junior.

---

## 📚 Documentação Adicional

- **[GRIMOIRE.md](docs/GRIMOIRE.md)** — Especificação completa do projeto (arquitetura, requisitos, user journeys, roadmap)
- **[Tech Spec MNY-6](docs/tech-specs/MNY-6-modelo-dados-migrations.md)** — Modelo de dados e migrations
- **Jira Board:** [https://wagner-dev.atlassian.net/jira/software/projects/MNY](https://wagner-dev.atlassian.net/jira/software/projects/MNY)

---

## 💬 Support

Open an issue on the repository for technical questions or bug reports.

**Maintainer:** Wagner Junior
