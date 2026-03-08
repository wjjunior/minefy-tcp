# Full-Stack VPS Deploy Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Deploy platform (NestJS), web (Next.js), and updated ingestor on VPS at 187.77.54.150 with Nginx reverse proxy (HTTP only, SSL later).

**Architecture:** Nginx on port 80 reverse-proxies to platform (3000) and web (3001). All services run via Docker Compose. Deploy script handles git pull, build, migrations (Alembic + TypeORM), and health checks. VPS setup script updated with HTTP/HTTPS firewall rules.

**Tech Stack:** Docker Compose, Nginx, NestJS, Next.js, PostgreSQL+PostGIS, Redis, Alembic, TypeORM

**VPS IP:** 187.77.54.150

---

### Task 1: Create Nginx Configuration

**Files:**
- Create: `nginx/nginx.conf`

**Step 1: Create nginx directory**

```bash
mkdir -p nginx
```

**Step 2: Create nginx.conf**

Create `nginx/nginx.conf`:

```nginx
worker_processes auto;
error_log /var/log/nginx/error.log warn;
pid /var/run/nginx.pid;

events {
    worker_connections 1024;
}

http {
    include /etc/nginx/mime.types;
    default_type application/octet-stream;

    log_format main '$remote_addr - $remote_user [$time_local] "$request" '
                    '$status $body_bytes_sent "$http_referer" '
                    '"$http_user_agent"';

    access_log /var/log/nginx/access.log main;
    sendfile on;
    keepalive_timeout 65;
    client_max_body_size 10m;

    # Gzip
    gzip on;
    gzip_vary on;
    gzip_proxied any;
    gzip_comp_level 6;
    gzip_types text/plain text/css application/json application/javascript text/xml application/xml application/xml+rss text/javascript;

    # Rate limiting
    limit_req_zone $binary_remote_addr zone=api:10m rate=30r/s;
    limit_req_zone $binary_remote_addr zone=web:10m rate=50r/s;

    # Health check endpoint (for Nginx container healthcheck)
    server {
        listen 80 default_server;
        server_name _;

        # Health check
        location /health {
            access_log off;
            return 200 '{"status":"ok"}';
            add_header Content-Type application/json;
        }

        # Platform API - /api/* and /graphql
        location /api/ {
            limit_req zone=api burst=20 nodelay;

            proxy_pass http://minefy-platform:3000/;
            proxy_http_version 1.1;
            proxy_set_header Upgrade $http_upgrade;
            proxy_set_header Connection "upgrade";
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
            proxy_read_timeout 90s;
            proxy_connect_timeout 10s;
        }

        # GraphQL endpoint
        location /graphql {
            limit_req zone=api burst=20 nodelay;

            proxy_pass http://minefy-platform:3000/graphql;
            proxy_http_version 1.1;
            proxy_set_header Upgrade $http_upgrade;
            proxy_set_header Connection "upgrade";
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
        }

        # WebSocket (Socket.io)
        location /socket.io/ {
            proxy_pass http://minefy-platform:3000/socket.io/;
            proxy_http_version 1.1;
            proxy_set_header Upgrade $http_upgrade;
            proxy_set_header Connection "upgrade";
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_read_timeout 86400;
        }

        # Platform health (direct)
        location /api/health {
            proxy_pass http://minefy-platform:3000/health;
            proxy_set_header Host $host;
            access_log off;
        }

        # Web Dashboard - everything else
        location / {
            limit_req zone=web burst=30 nodelay;

            proxy_pass http://minefy-web:3000;
            proxy_http_version 1.1;
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
        }

        # Next.js HMR / internals (in case of dev, but harmless in prod)
        location /_next/ {
            proxy_pass http://minefy-web:3000/_next/;
            proxy_http_version 1.1;
            proxy_set_header Host $host;
        }
    }
}
```

**Step 3: Commit**

```bash
git add nginx/nginx.conf
git commit -m "feat(deploy): add Nginx reverse proxy config"
```

---

### Task 2: Update docker-compose.yml for Nginx without profiles

The Nginx service currently uses `profiles: [production, with-nginx]`, meaning it won't start with a plain `docker compose up -d`. Change it to always start, and remove the SSL volume mount (no SSL for now).

**Files:**
- Modify: `docker-compose.yml:259-290`

**Step 1: Update Nginx service**

In `docker-compose.yml`, replace the entire nginx service block with:

```yaml
  # --- Nginx Reverse Proxy ---
  nginx:
    image: nginx:alpine
    restart: unless-stopped
    container_name: minefy-nginx
    depends_on:
      platform:
        condition: service_healthy
      web:
        condition: service_healthy
    ports:
      - "80:80"
    volumes:
      - ./nginx/nginx.conf:/etc/nginx/nginx.conf:ro
    networks:
      - minefy-net
    healthcheck:
      test: ["CMD", "wget", "--no-verbose", "--tries=1", "--spider", "http://localhost/health"]
      interval: 10s
      timeout: 5s
      retries: 3
      start_period: 10s
    deploy:
      resources:
        limits:
          cpus: '0.5'
          memory: 256M
    logging:
      driver: "json-file"
      options:
        max-size: "50m"
        max-file: "3"
```

Also remove `nginx-cache` from the volumes section (no longer used).

**Step 2: Update CORS_ORIGINS default**

In the platform service environment, change the CORS_ORIGINS default:

```yaml
      CORS_ORIGINS: ${CORS_ORIGINS:-http://187.77.54.150,http://localhost:3001}
```

**Step 3: Update NEXT_PUBLIC_API_URL default**

In the web service environment, change:

```yaml
      NEXT_PUBLIC_API_URL: ${NEXT_PUBLIC_API_URL:-http://187.77.54.150/api}
```

**Step 4: Commit**

```bash
git add docker-compose.yml
git commit -m "feat(deploy): enable Nginx, update CORS and API URL for VPS"
```

---

### Task 3: Create web health endpoint

The web Dockerfile healthcheck uses `/api/health` but the route doesn't exist. Create it.

**Files:**
- Create: `web/app/api/health/route.ts`

**Step 1: Create health route**

```typescript
import { NextResponse } from 'next/server';

export async function GET() {
  return NextResponse.json({ status: 'ok', timestamp: new Date().toISOString() });
}
```

**Step 2: Commit**

```bash
git add web/app/api/health/route.ts
git commit -m "feat(web): add /api/health endpoint for Docker healthcheck"
```

---

### Task 4: Move and update deploy.sh to project root

**Files:**
- Create: `scripts/deploy.sh` (new full-stack version at project root)
- Keep: `ingestor/scripts/deploy.sh` (untouched, legacy)

**Step 1: Create `scripts/deploy.sh`**

```bash
#!/usr/bin/env bash
# ═══════════════════════════════════════════════════════════════
# deploy.sh - Full-stack deploy: Ingestor + Platform + Web
#
# Usage:  bash scripts/deploy.sh
# Run from the project root (/root/projects/minefy-tcp)
# ═══════════════════════════════════════════════════════════════
set -euo pipefail

GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

info() { echo -e "${GREEN}[DEPLOY]${NC} $*"; }
warn() { echo -e "${YELLOW}[DEPLOY]${NC} $*"; }
fail() { echo -e "${RED}[ERROR]${NC}  $*"; exit 1; }
step() { echo -e "${BLUE}[STEP]${NC}  $*"; }

# ─── Check we're in the project root ───────────────────────
[[ -f docker-compose.yml ]] || fail "Run this script from the project root (where docker-compose.yml lives)."
[[ -f .env ]] || fail ".env file not found. Copy .env.example to .env and fill in your values."

# Source .env for local variable access
set -a
source .env
set +a

echo ""
info "═══════════════════════════════════════════════════"
info " Minefy TCP - Full Stack Deploy"
info "═══════════════════════════════════════════════════"
echo ""

# ─── 1. Pull latest code ─────────────────────────────────
step "1/8 Pulling latest code..."
git pull --ff-only

# ─── 2. Build all containers ─────────────────────────────
step "2/8 Building all containers..."
docker compose build

# ─── 3. Start infrastructure (DB + Redis) ────────────────
step "3/8 Starting database and Redis..."
docker compose up -d minefy-tcp-db redis

info "Waiting for PostgreSQL to be ready..."
for i in $(seq 1 60); do
    if docker compose exec -T minefy-tcp-db pg_isready -U "${DB_USER:-minefy}" &>/dev/null; then
        break
    fi
    if [[ $i -eq 60 ]]; then
        fail "PostgreSQL did not become ready in 60s."
    fi
    sleep 1
done
info "PostgreSQL is ready."

info "Waiting for Redis to be ready..."
for i in $(seq 1 30); do
    if docker compose exec -T redis redis-cli ping &>/dev/null; then
        break
    fi
    if [[ $i -eq 30 ]]; then
        fail "Redis did not become ready in 30s."
    fi
    sleep 1
done
info "Redis is ready."

# ─── 4. Run Ingestor migrations (Alembic) ────────────────
step "4/8 Running ingestor migrations (Alembic)..."
docker compose run --rm minefy-tcp python -m alembic upgrade head
info "Ingestor migrations complete."

# ─── 5. Run Platform migrations (TypeORM) ────────────────
step "5/8 Running platform migrations (TypeORM)..."
docker compose run --rm platform npx typeorm migration:run -d dist/data-source.js 2>/dev/null || \
docker compose run --rm platform node -e "
    const { DataSource } = require('typeorm');
    const { config } = require('./dist/config/database.config');
    const AppDataSource = new DataSource(config);
    AppDataSource.initialize().then(async (ds) => {
        await ds.runMigrations();
        console.log('Migrations completed');
        await ds.destroy();
        process.exit(0);
    }).catch(err => {
        console.error('Migration error:', err);
        process.exit(1);
    });
" || warn "No platform migrations to run (or migration runner not configured yet)."
info "Platform migrations step complete."

# ─── 6. Start all services ───────────────────────────────
step "6/8 Starting all services..."
docker compose up -d

# ─── 7. Health checks ────────────────────────────────────
step "7/8 Running health checks..."
sleep 5

check_health() {
    local name=$1
    local url=$2
    local max_wait=${3:-30}

    for i in $(seq 1 $max_wait); do
        if wget --no-verbose --tries=1 --spider "$url" 2>/dev/null; then
            info "$name is healthy."
            return 0
        fi
        sleep 2
    done
    warn "$name health check failed at $url (may still be starting)."
    return 1
}

# Check TCP ingestor
if nc -z localhost "${TCP_PORT:-9281}" 2>/dev/null; then
    info "TCP Ingestor is healthy (port ${TCP_PORT:-9281})."
else
    warn "TCP Ingestor not responding on port ${TCP_PORT:-9281}."
fi

# Check Platform API
check_health "Platform API" "http://localhost:${PLATFORM_PORT:-3000}/health" 30 || true

# Check Web Dashboard
check_health "Web Dashboard" "http://localhost:${WEB_PORT:-3001}" 30 || true

# Check Nginx
check_health "Nginx" "http://localhost:80/health" 15 || true

# ─── 8. Summary ──────────────────────────────────────────
step "8/8 Deploy summary"
echo ""
docker compose ps
echo ""
info "═══════════════════════════════════════════════════"
info " Deploy complete!"
info "═══════════════════════════════════════════════════"
echo ""
info "Services:"
info "  TCP Ingestor:   port ${TCP_PORT:-9281}"
info "  Platform API:   http://localhost:${PLATFORM_PORT:-3000}/health"
info "  Web Dashboard:  http://localhost:${WEB_PORT:-3001}"
info "  Nginx Proxy:    http://187.77.54.150"
echo ""
info "Logs:  docker compose logs -f"
info "Stop:  docker compose down"
echo ""
```

**Step 2: Make executable**

```bash
chmod +x scripts/deploy.sh
```

**Step 3: Commit**

```bash
git add scripts/deploy.sh
git commit -m "feat(deploy): full-stack deploy script at project root"
```

---

### Task 5: Update vps-setup.sh and move to project root

**Files:**
- Create: `scripts/vps-setup.sh` (updated version with HTTP/HTTPS ports)

**Step 1: Copy and update**

Copy `ingestor/scripts/vps-setup.sh` to `scripts/vps-setup.sh` and add firewall rules for ports 80 and 443:

After the existing UFW rules, add:

```bash
ufw allow 80/tcp comment "HTTP"
ufw allow 443/tcp comment "HTTPS"
```

Update the info message to reflect all open ports.

Update the "Next steps" section to reference `scripts/deploy.sh` instead of `ingestor/scripts/deploy.sh`.

**Step 2: Make executable**

```bash
chmod +x scripts/vps-setup.sh
```

**Step 3: Commit**

```bash
git add scripts/vps-setup.sh
git commit -m "feat(deploy): full-stack vps-setup.sh with HTTP/HTTPS firewall rules"
```

---

### Task 6: Update .env.example with production defaults

**Files:**
- Modify: `.env.example`

**Step 1: Update key values**

Update these values in `.env.example`:

```
CORS_ORIGINS=http://187.77.54.150,http://localhost:3001
NEXT_PUBLIC_API_URL=http://187.77.54.150/api
```

Add a comment block near the top explaining the VPS deployment:

```
# ─── VPS Deployment ───────────────────────────────────────────────────────────
# If deploying to VPS, update CORS_ORIGINS and NEXT_PUBLIC_API_URL
# with your VPS IP or domain:
#   CORS_ORIGINS=http://YOUR_IP_OR_DOMAIN
#   NEXT_PUBLIC_API_URL=http://YOUR_IP_OR_DOMAIN/api
```

**Step 2: Commit**

```bash
git add .env.example
git commit -m "docs: update .env.example with VPS deployment notes"
```

---

### Task 7: Verify builds and test locally

**Step 1: Build all Docker images**

```bash
docker compose build
```

Expected: All 4 images build successfully (ingestor, platform, web, nginx uses alpine image).

**Step 2: Verify Nginx config syntax**

```bash
docker run --rm -v $(pwd)/nginx/nginx.conf:/etc/nginx/nginx.conf:ro nginx:alpine nginx -t
```

Expected: `nginx: the configuration file /etc/nginx/nginx.conf syntax is ok`

**Step 3: Run platform tests**

```bash
cd platform && npm test
```

Expected: All 485 tests pass.

**Step 4: Run ingestor tests**

```bash
cd ingestor && source .venv/bin/activate && python -m pytest tests/ -v
```

Expected: All 97 tests pass.

**Step 5: Commit any fixes if needed**

---

### Task 8: Final commit and deployment instructions

**Step 1: Create final commit with all changes**

If any uncommitted changes remain, commit them.

**Step 2: Print deployment instructions**

After all changes are committed, display:

```
=== VPS Deployment Instructions ===

1. SSH into VPS:
   ssh deploy@187.77.54.150

2. Navigate to project:
   cd /root/projects/minefy-tcp

3. Pull latest changes:
   git pull

4. Configure .env (if first time):
   cp .env.example .env
   nano .env
   # Set: DB_PASSWORD, JWT_SECRET, JWT_REFRESH_SECRET
   # Set: CORS_ORIGINS=http://187.77.54.150
   # Set: NEXT_PUBLIC_API_URL=http://187.77.54.150/api

5. Run full deploy:
   bash scripts/deploy.sh

6. Verify:
   curl http://187.77.54.150/health           # Nginx
   curl http://187.77.54.150/api/health        # Platform API
   curl http://187.77.54.150/                  # Web Dashboard

7. Firewall (if not already done):
   sudo ufw allow 80/tcp
   sudo ufw allow 443/tcp
```
