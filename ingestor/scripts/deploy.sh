#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────
# deploy.sh — Build, migrate, and (re)start the application
#
# Usage:  bash scripts/deploy.sh
# Run from the project root (/root/projects/minefy-tcp)
# ─────────────────────────────────────────────────────────────
set -euo pipefail

GREEN='\033[0;32m'
RED='\033[0;31m'
NC='\033[0m'

info() { echo -e "${GREEN}[DEPLOY]${NC} $*"; }
fail() { echo -e "${RED}[ERROR]${NC}  $*"; exit 1; }

# ─── Check we're in the project root ───────────────────────
[[ -f docker-compose.yml ]] || fail "Run this script from the project root (where docker-compose.yml lives)."
[[ -f .env ]] || fail ".env file not found. Copy .env.example to .env and fill in your values."

# ─── Pull latest code ──────────────────────────────────────
info "Pulling latest code..."
git pull --ff-only

# ─── Build containers ──────────────────────────────────────
info "Building containers..."
docker compose build

# ─── Start database (wait for it to be ready) ──────────────
info "Starting database..."
docker compose up -d minefy-tcp-db

info "Waiting for PostgreSQL to be ready..."
for i in $(seq 1 30); do
    if docker compose exec minefy-tcp-db pg_isready -U "${DB_USER:-minefy}" &>/dev/null; then
        break
    fi
    if [[ $i -eq 30 ]]; then
        fail "PostgreSQL did not become ready in time."
    fi
    sleep 1
done
info "PostgreSQL is ready."

# ─── Run migrations ────────────────────────────────────────
info "Running database migrations..."
docker compose run --rm minefy-tcp alembic upgrade head

# ─── Start all services ────────────────────────────────────
info "Starting application..."
docker compose up -d

# ─── Verify ────────────────────────────────────────────────
sleep 2
if docker compose ps --format json | grep -q '"running"'; then
    info "═══════════════════════════════════════════════════"
    info " Deploy successful!"
    info "═══════════════════════════════════════════════════"
    echo ""
    docker compose ps
    echo ""
    info "TCP server listening on port ${TCP_PORT:-9281}"
    info "Logs: docker compose logs -f minefy-tcp"
else
    fail "Containers are not running. Check: docker compose logs"
fi
