# Minefy TCP Fleet Management Platform

[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-blue.svg)](https://www.typescriptlang.org/)
[![Python](https://img.shields.io/badge/Python-3.12-blue.svg)](https://www.python.org/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16%2BPostGIS-blue.svg)](https://www.postgresql.org/)
[![Docker](https://img.shields.io/badge/Docker-Compose-blue.svg)](https://www.docker.com/)

**Sistema completo de rastreamento veicular em tempo real para empresas com múltiplas operações (minerações, fábricas, centros de distribuição).** Recebe telemetria de dispositivos GPS GalileoSky via protocolo TCP proprietário, processa e persiste em banco de dados PostgreSQL + PostGIS, e expõe uma API REST com autenticação JWT e multi-tenancy.

---

## 📋 Visão Geral

### O que é o Minefy?

Minefy é uma plataforma de rastreamento de frotas e gestão de telemetria veicular projetada para empresas que operam múltiplas locações geográficas. O sistema resolve os seguintes problemas:

- **Falta de visibilidade** sobre frotas distribuídas geograficamente
- **Impossibilidade de monitorar veículos em tempo real**
- **Ausência de alertas automáticos** (velocidade, geocerca, combustível, etc.)
- **Dificuldade de gerar relatórios operacionais** de frota
- **Necessidade de segregar dados** entre múltiplas empresas (multi-tenant)

### Arquitetura de Alto Nível

```
Dispositivos GalileoSky (GPS/CAN bus)
        │
        ▼ (TCP porta 9281)
┌─────────────────────────┐
│   INGESTOR (Python)     │
│   • Recebe TCP          │
│   • Decode protocolo    │         ┌──────────────────────┐
│   • Valida CRC-16       │────────▶│   PostgreSQL 16      │
│   • Persiste batch      │         │   + PostGIS          │
│   • Auto-registro       │◀────────│   • Multi-tenancy    │
└─────────────────────────┘         │   • Geoespacial      │
                                    │   • Migrations       │
         ┌──────────────────┐       └──────────────────────┘
         │   PLATFORM API   │                 │
         │   (NestJS)       │─────────────────┘
         │   • Auth JWT     │
         │   • Multi-tenant │       ┌──────────────────────┐
         │   • RBAC + RLS   │       │   Redis 7            │
         │   • REST API     │◀──────│   • Pub/Sub          │
         │   • Health       │       │   • Cache (futuro)   │
         └──────────────────┘       └──────────────────────┘
                 │
                 ▼ (Planejado: Fase 2)
         ┌──────────────────┐
         │   WEB DASHBOARD  │
         │   (Next.js 14)   │
         │   • Mapa RT      │
         │   • Alertas      │
         │   • Relatórios   │
         └──────────────────┘
```

---

## ✨ Features Implementadas

### 🐍 Ingestor TCP (Python 3.12)

- [x] **Servidor TCP assíncrono** (`asyncio`) na porta configurável (default: 9281)
- [x] **Decodificação protocolo GalileoSky** (Main Packet `0x01` + Compressed Packet `0x08`)
- [x] **Validação CRC-16 Modbus** em todos os pacotes
- [x] **Parser de ~60 tags TLV** (GPS, CAN bus, sensores, eco-drive)
- [x] **Auto-registro de devices** desconhecidos com status `pending`
- [x] **Persistência batch** otimizada no PostgreSQL (buffer configurável)
- [x] **PostGIS integration** — coluna `position` com Geography(Point)
- [x] **Connection logging** — registra connect/disconnect, packets e bytes
- [x] **Migrations Alembic** — schema multi-tenant completo

### 🟢 Platform API (NestJS + TypeScript)

- [x] **Autenticação JWT**
  - Access token (15min) + Refresh token (7 dias)
  - Bcrypt para hashing de senhas
  - Refresh token rotation
- [x] **Multi-tenancy**
  - `TenantContext` via `AsyncLocalStorage`
  - `TenantMiddleware` extrai `tenantId` do JWT
  - Isolamento completo de dados por tenant
- [x] **RBAC (Role-Based Access Control)**
  - Roles: `super_admin`, `owner`, `admin`, `operator`, `viewer`
  - Guards: `RolesGuard`, `OperationGuard`
  - Permissões granulares por módulo
- [x] **RLS (Row-Level Security)**
  - Todas as queries filtram automaticamente por `tenant_id`
  - `TenantBaseRepository` abstrai a lógica
- [x] **Entidades TypeORM completas**
  - Tenant, Contract, User, Operation, Device, Vehicle
  - Telemetry, Geofence, AlertRule, AlertEvent, ConnectionLog
- [x] **Health check endpoint** (`/health`)
- [x] **User management** (CRUD, convites, permissões por operação)

### 🐳 Docker Setup

- [x] **docker-compose.yml** — Production-ready configuration
- [x] **docker-compose.override.yml** — Development tools (hot reload, debug ports)
- [x] **Health checks** for all services with proper intervals/timeouts
- [x] **Resource limits** (CPU/memory) for production stability
- [x] **Networks** with custom subnet configuration
- [x] **Log rotation** to prevent disk exhaustion
- [x] **Scripts**:
  - `scripts/db-setup.sh` — Database initialization with migrations
  - `scripts/db-backup.sh` — Automated backup/restore operations
  - `reset.sh` — Environment reset (containers, volumes, images)

### 🔄 CI/CD Pipeline

- [x] **GitHub Actions**:
  - Build & Test workflow (lint, unit tests, integration tests)
  - Security scanning with Trivy
  - Docker image builds with multi-arch support
  - Automated deployment to Staging/Production
- [x] **Container Registry** (GitHub Container Registry)
- [x] **Automated backups** before production deployments
- [x] **Health checks** post-deployment

---

## 🗂️ Estrutura do Projeto

```
minefy-tcp/
├── docker-compose.yml          # Orquestração de serviços
├── .env.example                # Template de variáveis de ambiente
├── setup.sh                    # Script de setup automatizado
├── reset.sh                    # Script de reset completo
├── simulate_device.py          # Simulador de dispositivo GPS
├── README.md                   # Esta documentação
│
├── docs/
│   ├── GRIMOIRE.md             # Especificação completa do projeto
│   └── tech-specs/
│       └── MNY-6-modelo-dados-migrations.md
│
├── ingestor/                   # ⚙️ TCP Ingestor (Python 3.12)
│   ├── src/
│   │   ├── main.py             # Entry point
│   │   ├── config.py           # Configuração centralizada
│   │   ├── database/
│   │   │   ├── engine.py       # AsyncEngine SQLAlchemy
│   │   │   ├── models.py       # Modelos SQLAlchemy (multi-tenant)
│   │   │   └── writer.py       # Batch writer para telemetria
│   │   ├── protocol/
│   │   │   ├── crc.py          # CRC-16 Modbus
│   │   │   ├── tags.py         # Mapeamento tags standard
│   │   │   ├── ext_tags.py     # Mapeamento tags extended
│   │   │   ├── tag_parsers.py  # Parsers por tipo de tag
│   │   │   └── packet_parser.py # Decodificador de pacotes
│   │   ├── server/
│   │   │   ├── tcp_server.py   # Servidor TCP asyncio
│   │   │   └── connection.py   # Handler de conexões
│   │   ├── state/
│   │   │   └── device_state.py # Estado de devices conectados
│   │   └── utils/
│   │       └── logging.py      # Setup de logs
│   ├── migrations/             # Alembic migrations
│   ├── tests/
│   ├── alembic.ini
│   ├── pyproject.toml
│   └── Dockerfile
│
├── platform/                   # 🟢 Platform API (NestJS + TypeORM)
│   ├── src/
│   │   ├── main.ts             # Bootstrap da aplicação
│   │   ├── app.module.ts       # Módulo raiz
│   │   ├── config/
│   │   │   └── typeorm.config.ts
│   │   ├── auth/               # 🔐 Autenticação JWT
│   │   │   ├── auth.controller.ts
│   │   │   ├── auth.service.ts
│   │   │   ├── jwt.strategy.ts
│   │   │   ├── jwt-auth.guard.ts
│   │   │   └── dto/
│   │   ├── common/
│   │   │   ├── tenant/         # 🏢 Multi-tenancy
│   │   │   │   ├── tenant.context.ts
│   │   │   │   ├── tenant.middleware.ts
│   │   │   │   └── tenant-base.repository.ts
│   │   │   └── rbac/           # 🛡️ RBAC
│   │   │       ├── roles.enum.ts
│   │   │       ├── roles.guard.ts
│   │   │       ├── operation.guard.ts
│   │   │       └── permissions.ts
│   │   ├── entities/           # 📦 TypeORM Entities
│   │   │   ├── tenant.entity.ts
│   │   │   ├── contract.entity.ts
│   │   │   ├── user.entity.ts
│   │   │   ├── operation.entity.ts
│   │   │   ├── device.entity.ts
│   │   │   ├── vehicle.entity.ts
│   │   │   ├── telemetry.entity.ts
│   │   │   ├── geofence.entity.ts
│   │   │   ├── alert-rule.entity.ts
│   │   │   ├── alert-event.entity.ts
│   │   │   └── connection-log.entity.ts
│   │   ├── users/              # Módulo de usuários
│   │   └── health/             # Health check
│   ├── test/
│   ├── health-check.js         # Script de health check externo
│   ├── package.json
│   ├── tsconfig.json
│   ├── nest-cli.json
│   └── Dockerfile
│
└── web/                        # 🌐 Web Dashboard (Next.js - Planejado)
    ├── app/
    ├── components/
    ├── package.json
    └── Dockerfile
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
| **TCP Ingestor** | `tcp://localhost:9281` | Recebe dados de dispositivos IoT |
| **Platform API** | `http://localhost:3000` | API REST (NestJS) |
| **Health Check** | `http://localhost:3000/health` | Status do serviço |
| **Web Dashboard** | `http://localhost:3001` | Dashboard web *(Fase 2)* |
| **PostgreSQL** | `localhost:5433` | Banco de dados (acesso externo) |
| **Redis** | `localhost:6379` | Cache (acesso externo) |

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

## 🧪 Testando com Simulador

Use o script `simulate_device.py` para simular um dispositivo GPS enviando telemetria:

```bash
# Executar simulador (envia 10 pacotes a cada 5 segundos)
python simulate_device.py --device-id 353451234567890 --count 10 --interval 5
```

**Parâmetros:**

- `--host`: Hostname do TCP ingestor (default: `localhost`)
- `--port`: Porta TCP (default: `9281`)
- `--device-id`: IMEI do dispositivo (15 dígitos)
- `--interval`: Intervalo entre envios em segundos (default: `5`)
- `--count`: Número de pacotes a enviar (default: `5`)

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

⚠️ **Nota:** Atualmente o Platform não possui migrations próprias — o schema é gerenciado pelo Ingestor via Alembic. Em produção, configure `synchronize: false` no TypeORM.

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

## 🔐 API Documentation

### Autenticação (JWT)

#### Login

```http
POST /auth/login
Content-Type: application/json

{
  "email": "admin@demo.com",
  "password": "admin123"
}
```

**Resposta:**

```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiIs...",
  "refreshToken": "eyJhbGciOiJIUzI1NiIs...",
  "user": {
    "id": 1,
    "name": "Admin Demo",
    "email": "admin@demo.com",
    "role": "admin",
    "tenantId": 1
  }
}
```

#### Refresh Token

```http
POST /auth/refresh
Content-Type: application/json

{
  "refreshToken": "eyJhbGciOiJIUzI1NiIs..."
}
```

### Endpoints Protegidos

Todos os endpoints (exceto `/auth/login` e `/auth/refresh`) requerem header `Authorization`:

```http
GET /users/me
Authorization: Bearer eyJhbGciOiJIUzI1NiIs...
```

### Multi-Tenancy

O `tenantId` é automaticamente extraído do JWT e aplicado em todas as queries. Não é possível acessar dados de outros tenants.

### Roles e Permissões

| Role | Descrição | Permissões |
|------|-----------|------------|
| `super_admin` | Equipe Minefy | Cross-tenant, todas funcionalidades |
| `owner` | Dono da empresa cliente | Todas operações do tenant, configurações |
| `admin` | Gerente de operações | Todas operações do tenant, config de alertas e usuários |
| `operator` | Operador de sala de controle | Operações específicas, responde alertas |
| `viewer` | Acesso somente leitura | Operações específicas, apenas visualização |

### Endpoints Principais

| Método | Endpoint | Descrição | Roles |
|--------|----------|-----------|-------|
| `POST` | `/auth/login` | Login | Public |
| `POST` | `/auth/refresh` | Refresh token | Public |
| `GET` | `/users/me` | Usuário logado | All |
| `GET` | `/health` | Health check | Public |
| `GET` | `/users` | Listar usuários | `admin`, `owner` |
| `POST` | `/users` | Criar usuário | `admin`, `owner` |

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

### ✅ MVP (Implementado)

- [x] Ingestor TCP Python (decodificação GalileoSky, auto-registro, PostGIS)
- [x] Platform NestJS (Auth JWT, multi-tenancy, RBAC, RLS, CRUD de entidades)
- [x] Docker setup completo (compose, health checks, scripts)
- [x] Migrations Alembic (schema multi-tenant com PostGIS)
- [x] Modelos SQLAlchemy (todas as entidades do Grimório)
- [x] TypeORM entities (todas as entidades do Grimório)
- [x] Documentação completa (README, .env.example, GRIMOIRE)

### 🚧 Fase 2 (Planejado)

- [ ] **Dashboard Web (Next.js 14)**
  - Mapa interativo com veículos em tempo real
  - Auto-zoom bounding box
  - Popups de veículos
  - Geocercas como overlays
  - KPIs sidebar
  - Tela de alertas
  - Replay de rotas
- [ ] **Alert Engine**
  - Regras de velocidade, geocerca, offline, bateria, combustível, temperatura
  - Notificações in-app (WebSocket)
  - Notificações por email (Resend/SendGrid)
  - Webhooks para integrações
- [ ] **Redis Pub/Sub**
  - Eventos: `telemetry:received`, `device:connected`, `device:disconnected`, `device:registered`
  - Subscriber no Platform para processar eventos
- [ ] **Módulo Driver** (motoristas)
- [ ] **Relatórios**
  - Km rodados
  - Alertas por tipo/veículo/período
  - Exportação PDF/CSV
- [ ] **Purge de dados por retenção** (job diário)

### 🔮 Fase 3 (Futuro)

- [ ] **WebSocket real-time** (telemetria, alertas)
- [ ] **GraphQL API** (alternativa ao REST)
- [ ] **Relatórios avançados** (velocidade, consumo, tempo parado, eco score)
- [ ] **Push notifications mobile** (FCM)
- [ ] **App mobile** (PWA ou React Native)
- [ ] **API pública** (OpenAPI/Swagger)
- [ ] **Integração Grafana** (datasource PostgreSQL)
- [ ] **Multi-idioma** (i18n)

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

## 📝 Licença

Released under the [MIT License](LICENSE) © 2026 Wagner Junior.

Todos os direitos reservados. Este software é proprietário e não pode ser copiado, modificado ou distribuído sem autorização expressa da Minefy.

---

## 📚 Documentação Adicional

- **[GRIMOIRE.md](docs/GRIMOIRE.md)** — Especificação completa do projeto (arquitetura, requisitos, user journeys, roadmap)
- **[Tech Spec MNY-6](docs/tech-specs/MNY-6-modelo-dados-migrations.md)** — Modelo de dados e migrations
- **Jira Board:** [https://wagner-dev.atlassian.net/jira/software/projects/MNY](https://wagner-dev.atlassian.net/jira/software/projects/MNY)

---

## 💬 Suporte

Para questões técnicas ou dúvidas sobre o projeto, abra uma issue no repositório ou entre em contato com a equipe de desenvolvimento.

**Equipe:**
- **Tech Lead:** Sebas Tian
- **CTO:** Albedo
- **Stakeholder Agent:** Demiurge
