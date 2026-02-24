#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────
# openclaw-setup.sh — Setup minefy-tcp inside an OpenClaw container
#
# Run inside the container:
#   cd /data/projects/minefy-tcp
#   bash scripts/openclaw-setup.sh
#
# This script:
#   1. Installs Python 3, PostgreSQL + PostGIS via brew
#   2. Creates the database and user
#   3. Installs Python dependencies
#   4. Runs Alembic migrations
#   5. Creates start/stop helper scripts
# ─────────────────────────────────────────────────────────────
set -euo pipefail

# ─── Colors ─────────────────────────────────────────────────
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

info()  { echo -e "${GREEN}[INFO]${NC}  $*"; }
warn()  { echo -e "${YELLOW}[WARN]${NC}  $*"; }
fail()  { echo -e "${RED}[ERROR]${NC} $*"; exit 1; }

# ─── Config ─────────────────────────────────────────────────
PROJECT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
VENV_DIR="$PROJECT_DIR/.venv"

DB_NAME="${DB_NAME:-minefy_tcp}"
DB_USER="${DB_USER:-minefy}"
DB_PASSWORD="${DB_PASSWORD:-minefy_secret}"
DB_PORT="${DB_PORT:-5432}"
TCP_PORT="${TCP_PORT:-9281}"
LOG_LEVEL="${LOG_LEVEL:-INFO}"

# ─── Check we're in the right place ────────────────────────
[[ -f "$PROJECT_DIR/pyproject.toml" ]] || fail "Cannot find pyproject.toml. Run this from the project root."

info "Setting up minefy-tcp in: $PROJECT_DIR"

# ─── Detect package manager and setup PATH early ───────────
if command -v brew &>/dev/null; then
    PKG_MANAGER="brew"
    BREW_PREFIX="$(brew --prefix)"
    # Add brew + postgresql binaries to PATH immediately
    export PATH="$BREW_PREFIX/opt/postgresql@16/bin:$BREW_PREFIX/opt/python@3/bin:$BREW_PREFIX/bin:$PATH"
elif command -v apt-get &>/dev/null; then
    PKG_MANAGER="apt"
    BREW_PREFIX=""
else
    fail "No supported package manager found (brew or apt)."
fi
info "Using package manager: $PKG_MANAGER"

# ─── 1. Install system packages ────────────────────────────
info "Installing system packages..."

if [[ "$PKG_MANAGER" == "brew" ]]; then
    HOMEBREW_NO_AUTO_UPDATE=1 brew install python@3 postgresql@16 postgis 2>/dev/null || {
        warn "Some packages may already be installed, continuing..."
    }

    # Refresh PATH after install (postgresql bin may not have existed before)
    export PATH="$BREW_PREFIX/opt/postgresql@16/bin:$BREW_PREFIX/opt/python@3/bin:$BREW_PREFIX/bin:$PATH"

    PG_DATA="$BREW_PREFIX/var/postgresql@16"
else
    apt-get update -qq
    apt-get install -y -qq \
        python3 python3-pip python3-venv \
        postgresql postgresql-client postgis curl \
        > /dev/null 2>&1
    PG_DATA="/var/lib/postgresql/data"
fi

# Verify PostgreSQL binaries are available
if ! command -v pg_ctl &>/dev/null; then
    # Try to find pg_ctl in common locations
    for candidate in \
        "$BREW_PREFIX/opt/postgresql@16/bin" \
        "$BREW_PREFIX/Cellar/postgresql@16"/*/bin \
        /usr/lib/postgresql/*/bin; do
        if [[ -x "$candidate/pg_ctl" ]]; then
            export PATH="$candidate:$PATH"
            info "Found PostgreSQL binaries in: $candidate"
            break
        fi
    done
fi

command -v pg_ctl &>/dev/null || fail "pg_ctl not found. PostgreSQL installation may have failed."
command -v initdb &>/dev/null || fail "initdb not found. PostgreSQL installation may have failed."

info "System packages installed."
info "pg_ctl: $(which pg_ctl)"

# ─── 2. Start PostgreSQL ────────────────────────────────────
info "Starting PostgreSQL..."

if [[ "$PKG_MANAGER" == "brew" ]]; then
    # Create data directory if needed
    mkdir -p "$PG_DATA"

    # Initialize database if empty
    if [[ -z "$(ls -A "$PG_DATA" 2>/dev/null)" ]]; then
        info "Initializing PostgreSQL database..."
        initdb -D "$PG_DATA" --username="$(whoami)"
    fi

    # Create log directory
    mkdir -p "$BREW_PREFIX/var/log"

    # Start PostgreSQL via pg_ctl (brew services may not work in containers)
    if pg_isready &>/dev/null; then
        info "PostgreSQL is already running."
    else
        pg_ctl -D "$PG_DATA" -l "$BREW_PREFIX/var/log/postgresql@16.log" start
    fi

    # Wait for PostgreSQL to be ready
    for i in $(seq 1 15); do
        if pg_isready &>/dev/null; then
            break
        fi
        if [[ $i -eq 15 ]]; then
            warn "PostgreSQL log:"
            tail -20 "$BREW_PREFIX/var/log/postgresql@16.log" 2>/dev/null || true
            fail "PostgreSQL did not become ready in time."
        fi
        sleep 1
    done

    PG_SUPERUSER="$(whoami)"
else
    service postgresql start 2>/dev/null || \
        pg_ctlcluster "$(pg_lsclusters -h | awk '{print $1, $2}')" start 2>/dev/null || \
        warn "Could not auto-start PostgreSQL."

    for i in $(seq 1 15); do
        if su - postgres -c "pg_isready" &>/dev/null; then
            break
        fi
        if [[ $i -eq 15 ]]; then
            fail "PostgreSQL did not become ready in time."
        fi
        sleep 1
    done

    PG_SUPERUSER="postgres"
fi
info "PostgreSQL is running."

# ─── 3. Create database and user ───────────────────────────
info "Setting up database..."

run_psql() {
    if [[ "$PG_SUPERUSER" == "postgres" ]]; then
        su - postgres -c "psql $*"
    else
        psql "$@"
    fi
}

# Create user (skip if already exists)
run_psql -tc "SELECT 1 FROM pg_roles WHERE rolname='$DB_USER'" 2>/dev/null | grep -q 1 || \
    run_psql -c "CREATE USER $DB_USER WITH PASSWORD '$DB_PASSWORD';"

# Create database (skip if already exists)
run_psql -tc "SELECT 1 FROM pg_database WHERE datname='$DB_NAME'" 2>/dev/null | grep -q 1 || \
    run_psql -c "CREATE DATABASE $DB_NAME OWNER $DB_USER;"

# Enable PostGIS extension
run_psql -d "$DB_NAME" -c 'CREATE EXTENSION IF NOT EXISTS postgis;' 2>/dev/null || \
    warn "PostGIS extension could not be enabled (may not be installed)."

info "Database '$DB_NAME' ready (user: $DB_USER)."

# ─── 4. Configure pg_hba for password auth ──────────────────
PG_HBA=$(run_psql -t -c 'SHOW hba_file' 2>/dev/null | xargs)
if [[ -n "$PG_HBA" ]] && [[ -f "$PG_HBA" ]] && ! grep -q "$DB_USER" "$PG_HBA" 2>/dev/null; then
    info "Configuring PostgreSQL authentication..."
    echo "local   $DB_NAME   $DB_USER   md5" >> "$PG_HBA"
    echo "host    $DB_NAME   $DB_USER   127.0.0.1/32   md5" >> "$PG_HBA"
    pg_ctl -D "$PG_DATA" reload 2>/dev/null || true
fi

# ─── 5. Create Python venv and install deps ────────────────
info "Setting up Python environment..."
cd "$PROJECT_DIR"

PYTHON_BIN="python3"
if [[ "$PKG_MANAGER" == "brew" ]]; then
    BREW_PYTHON="$BREW_PREFIX/opt/python@3/bin/python3"
    [[ -x "$BREW_PYTHON" ]] && PYTHON_BIN="$BREW_PYTHON"
fi

if [[ ! -d "$VENV_DIR" ]]; then
    "$PYTHON_BIN" -m venv "$VENV_DIR"
fi

source "$VENV_DIR/bin/activate"
pip install --quiet --upgrade pip
pip install --quiet .
info "Python dependencies installed."

# ─── 6. Write .env file ────────────────────────────────────
ENV_FILE="$PROJECT_DIR/.env"
if [[ ! -f "$ENV_FILE" ]]; then
    info "Creating .env file..."
    cat > "$ENV_FILE" <<EOF
# ─── Database ───────────────────────────────────────
DB_NAME=$DB_NAME
DB_USER=$DB_USER
DB_PASSWORD=$DB_PASSWORD
DB_HOST=127.0.0.1
DB_PORT=$DB_PORT

# ─── TCP Server ─────────────────────────────────────
TCP_PORT=$TCP_PORT
LOG_LEVEL=$LOG_LEVEL

# ─── Timezone ───────────────────────────────────────
TZ=America/Sao_Paulo
EOF
    info ".env file created."
else
    warn ".env file already exists, skipping."
fi

# ─── 7. Export env vars and run migrations ──────────────────
info "Running database migrations..."
export DB_HOST=127.0.0.1
export DB_PORT=$DB_PORT
export DB_NAME=$DB_NAME
export DB_USER=$DB_USER
export DB_PASSWORD=$DB_PASSWORD
export TCP_PORT=$TCP_PORT
export LOG_LEVEL=$LOG_LEVEL

python -m alembic upgrade head
info "Migrations applied."

# ─── 8. Create start/stop helper scripts ───────────────────
info "Creating helper scripts..."

# Store the pg_ctl path found during setup
PG_CTL_PATH="$(which pg_ctl)"
PG_BIN_DIR="$(dirname "$PG_CTL_PATH")"

cat > "$PROJECT_DIR/start.sh" <<STARTEOF
#!/usr/bin/env bash
# Start minefy-tcp server in the background
set -euo pipefail
DIR="\$(cd "\$(dirname "\$0")" && pwd)"
PIDFILE="\$DIR/.minefy-tcp.pid"

if [[ -f "\$PIDFILE" ]] && kill -0 "\$(cat "\$PIDFILE")" 2>/dev/null; then
    echo "Server is already running (PID \$(cat "\$PIDFILE"))"
    exit 1
fi

# Ensure PostgreSQL and brew binaries are on PATH
export PATH="$PG_BIN_DIR:$BREW_PREFIX/bin:\$PATH"

# Ensure PostgreSQL is running
if ! pg_isready &>/dev/null; then
    echo "Starting PostgreSQL..."
    pg_ctl -D "$PG_DATA" -l "$BREW_PREFIX/var/log/postgresql@16.log" start
    sleep 2
fi

# Load environment
set -a
source "\$DIR/.env"
export DB_HOST="\${DB_HOST:-127.0.0.1}"
set +a

# Activate venv and start
mkdir -p "\$DIR/logs"
source "\$DIR/.venv/bin/activate"
nohup python -m src.main > "\$DIR/logs/server.log" 2>&1 &
echo \$! > "\$PIDFILE"
echo "Server started (PID \$!) — TCP port \${TCP_PORT:-9281}"
echo "Logs: tail -f \$DIR/logs/server.log"
STARTEOF

cat > "$PROJECT_DIR/stop.sh" <<'STOPEOF'
#!/usr/bin/env bash
# Stop minefy-tcp server
DIR="$(cd "$(dirname "$0")" && pwd)"
PIDFILE="$DIR/.minefy-tcp.pid"

if [[ ! -f "$PIDFILE" ]]; then
    echo "No PID file found. Server may not be running."
    exit 0
fi

PID=$(cat "$PIDFILE")
if kill -0 "$PID" 2>/dev/null; then
    echo "Stopping server (PID $PID)..."
    kill "$PID"
    for i in $(seq 1 10); do
        if ! kill -0 "$PID" 2>/dev/null; then
            break
        fi
        sleep 1
    done
    if kill -0 "$PID" 2>/dev/null; then
        echo "Forcing shutdown..."
        kill -9 "$PID"
    fi
    echo "Server stopped."
else
    echo "Process $PID is not running."
fi
rm -f "$PIDFILE"
STOPEOF

chmod +x "$PROJECT_DIR/start.sh" "$PROJECT_DIR/stop.sh"

# Create logs directory
mkdir -p "$PROJECT_DIR/logs"

# ─── 9. Create auto-start script for container restart ─────
cat > "$PROJECT_DIR/autostart.sh" <<AUTOEOF
#!/usr/bin/env bash
# Auto-start minefy-tcp on container boot
# Add to crontab: @reboot $PROJECT_DIR/autostart.sh
set -euo pipefail

export PATH="$PG_BIN_DIR:$BREW_PREFIX/bin:\$PATH"

sleep 5
bash "$PROJECT_DIR/start.sh"
AUTOEOF
chmod +x "$PROJECT_DIR/autostart.sh"

# ─── Done ───────────────────────────────────────────────────
echo ""
info "═══════════════════════════════════════════════════════════"
info " Setup complete!"
info "═══════════════════════════════════════════════════════════"
echo ""
info "Start the server:"
info "  cd $PROJECT_DIR && bash start.sh"
echo ""
info "Stop the server:"
info "  bash stop.sh"
echo ""
info "View logs:"
info "  tail -f $PROJECT_DIR/logs/server.log"
echo ""
info "TCP server will listen on: 0.0.0.0:$TCP_PORT"
echo ""
warn "IMPORTANT: Port $TCP_PORT must be accessible from outside."
warn "If only port 63277 is exposed on this container, either:"
warn "  1. Set TCP_PORT=63277 in .env and restart, or"
warn "  2. Recreate the container with -p $TCP_PORT:$TCP_PORT"
echo ""
info "Auto-start on container reboot:"
info "  (crontab -l 2>/dev/null; echo '@reboot $PROJECT_DIR/autostart.sh') | crontab -"
echo ""
info "Test with the device simulator:"
info "  python scripts/simulate_device.py --host <VPS_IP> --port $TCP_PORT"
