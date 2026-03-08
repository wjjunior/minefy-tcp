#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# Minefy TCP - Full-Stack Deploy Script
# VPS: 187.77.54.150
# ==============================================================================

# Colors
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Helper functions
info()  { echo -e "${BLUE}[INFO]${NC}  $*"; }
warn()  { echo -e "${YELLOW}[WARN]${NC}  $*"; }
fail()  { echo -e "${RED}[FAIL]${NC}  $*"; exit 1; }
step()  { echo -e "${GREEN}[STEP]${NC}  $*"; }

# ==============================================================================
# 1. Pre-flight checks
# ==============================================================================
step "1/10 - Pre-flight checks"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"

cd "$PROJECT_ROOT"

if [[ ! -f "docker-compose.yml" ]]; then
    fail "docker-compose.yml not found in $PROJECT_ROOT. Are you in the project root?"
fi
info "Project root: $PROJECT_ROOT"

if [[ ! -f ".env" ]]; then
    fail ".env file not found in $PROJECT_ROOT. Copy .env.example and configure it."
fi
info ".env file found"

# ==============================================================================
# 2. Source environment variables
# ==============================================================================
step "2/10 - Loading environment variables"

set -a
# shellcheck disable=SC1091
source .env
set +a

TCP_PORT="${TCP_PORT:-9281}"
PLATFORM_PORT="${PLATFORM_PORT:-3000}"
WEB_PORT="${WEB_PORT:-3001}"
DB_USER="${DB_USER:-minefy}"

info "TCP_PORT=$TCP_PORT  PLATFORM_PORT=$PLATFORM_PORT  WEB_PORT=$WEB_PORT  DB_USER=$DB_USER"

# ==============================================================================
# 3. Pull latest code
# ==============================================================================
step "3/10 - Pulling latest code (fast-forward only)"

if ! git pull --ff-only; then
    fail "git pull --ff-only failed. Resolve divergent history before deploying."
fi
info "Code is up to date"

# ==============================================================================
# 4. Build Docker images
# ==============================================================================
step "4/10 - Building Docker images"

docker compose build
info "Docker images built successfully"

# ==============================================================================
# 5. Start database and Redis
# ==============================================================================
step "5/10 - Starting PostgreSQL and Redis"

docker compose up -d minefy-tcp-db redis
info "Database and Redis containers started"

# ==============================================================================
# 6. Wait for PostgreSQL
# ==============================================================================
step "6/10 - Waiting for PostgreSQL to be ready (up to 60s)"

SECONDS_WAITED=0
MAX_WAIT_PG=60

until docker compose exec -T minefy-tcp-db pg_isready -U "$DB_USER" > /dev/null 2>&1; do
    if [[ $SECONDS_WAITED -ge $MAX_WAIT_PG ]]; then
        fail "PostgreSQL did not become ready within ${MAX_WAIT_PG}s"
    fi
    sleep 2
    SECONDS_WAITED=$((SECONDS_WAITED + 2))
    info "Waiting for PostgreSQL... (${SECONDS_WAITED}s)"
done
info "PostgreSQL is ready (took ${SECONDS_WAITED}s)"

# ==============================================================================
# 7. Wait for Redis
# ==============================================================================
step "7/10 - Waiting for Redis to be ready (up to 30s)"

SECONDS_WAITED=0
MAX_WAIT_REDIS=30

until docker compose exec -T redis redis-cli ping 2>/dev/null | grep -q PONG; do
    if [[ $SECONDS_WAITED -ge $MAX_WAIT_REDIS ]]; then
        fail "Redis did not become ready within ${MAX_WAIT_REDIS}s"
    fi
    sleep 2
    SECONDS_WAITED=$((SECONDS_WAITED + 2))
    info "Waiting for Redis... (${SECONDS_WAITED}s)"
done
info "Redis is ready (took ${SECONDS_WAITED}s)"

# ==============================================================================
# 8. Run ingestor (Alembic) migrations
# ==============================================================================
step "8/10 - Running ingestor migrations (Alembic)"

if ! docker compose run --rm minefy-tcp python -m alembic upgrade head; then
    fail "Ingestor Alembic migrations failed"
fi
info "Ingestor migrations applied successfully"

# ==============================================================================
# 9. Run platform (TypeORM) migrations
# ==============================================================================
step "9/10 - Running platform migrations (TypeORM)"

if docker compose run --rm platform npx typeorm migration:run -d dist/data-source.js; then
    info "Platform migrations applied successfully"
else
    warn "Standard TypeORM migration command failed, trying fallback..."
    if docker compose run --rm platform node -e "
        const { DataSource } = require('typeorm');
        const ds = require('./dist/data-source.js');
        const dataSource = ds.default || ds.AppDataSource || ds;
        (async () => {
            if (!dataSource.isInitialized) await dataSource.initialize();
            await dataSource.runMigrations();
            console.log('Migrations applied via fallback');
            await dataSource.destroy();
        })().catch(e => { console.error(e); process.exit(1); });
    "; then
        info "Platform migrations applied via fallback"
    else
        fail "Platform migrations failed (both standard and fallback)"
    fi
fi

# ==============================================================================
# 10. Start all services
# ==============================================================================
step "10/10 - Starting all services"

docker compose up -d
info "All services started"

# ==============================================================================
# Health checks
# ==============================================================================
echo ""
info "Running health checks..."

HEALTH_OK=true

# TCP Ingestor
if timeout 5 bash -c "echo > /dev/tcp/127.0.0.1/$TCP_PORT" 2>/dev/null; then
    info "TCP Ingestor (port $TCP_PORT) .......... ${GREEN}OK${NC}"
else
    warn "TCP Ingestor (port $TCP_PORT) .......... ${RED}UNREACHABLE${NC}"
    HEALTH_OK=false
fi

# Platform /health
if curl -sf --max-time 5 "http://127.0.0.1:$PLATFORM_PORT/health" > /dev/null 2>&1; then
    info "Platform /health (port $PLATFORM_PORT) ..... ${GREEN}OK${NC}"
else
    warn "Platform /health (port $PLATFORM_PORT) ..... ${RED}UNREACHABLE${NC}"
    HEALTH_OK=false
fi

# Web
if curl -sf --max-time 5 "http://127.0.0.1:$WEB_PORT" > /dev/null 2>&1; then
    info "Web (port $WEB_PORT) ..................... ${GREEN}OK${NC}"
else
    warn "Web (port $WEB_PORT) ..................... ${RED}UNREACHABLE${NC}"
    HEALTH_OK=false
fi

# Nginx /health
if curl -sf --max-time 5 "http://127.0.0.1:80/health" > /dev/null 2>&1; then
    info "Nginx /health (port 80) .............. ${GREEN}OK${NC}"
else
    warn "Nginx /health (port 80) .............. ${RED}UNREACHABLE${NC}"
    HEALTH_OK=false
fi

# ==============================================================================
# Summary
# ==============================================================================
echo ""
echo -e "${BLUE}================================================================${NC}"
echo -e "${BLUE}                    DEPLOY SUMMARY${NC}"
echo -e "${BLUE}================================================================${NC}"
echo ""
echo -e "  VPS:          ${GREEN}187.77.54.150${NC}"
echo -e "  Project:      $PROJECT_ROOT"
echo -e "  Branch:       $(git rev-parse --abbrev-ref HEAD)"
echo -e "  Commit:       $(git rev-parse --short HEAD)"
echo -e "  Timestamp:    $(date '+%Y-%m-%d %H:%M:%S %Z')"
echo ""

if [[ "$HEALTH_OK" == true ]]; then
    echo -e "  Health:       ${GREEN}ALL SERVICES HEALTHY${NC}"
else
    echo -e "  Health:       ${YELLOW}SOME SERVICES UNREACHABLE (see warnings above)${NC}"
fi

echo ""
echo -e "${BLUE}--- Container Status ---${NC}"
docker compose ps
echo ""
echo -e "${BLUE}================================================================${NC}"
echo -e "${GREEN}Deploy complete.${NC}"
echo -e "${BLUE}================================================================${NC}"
