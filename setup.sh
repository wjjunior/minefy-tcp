#!/bin/bash
# ═══════════════════════════════════════════════════════════════════════════════
# setup.sh - Minefy TCP Development Environment Setup
# MNY-68: Script de inicialização completa do projeto
# ═══════════════════════════════════════════════════════════════════════════════

set -e

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color

# Script directory
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_NAME="Minefy TCP"

# Default values
SKIP_DEPS_CHECK=false
SKIP_MIGRATIONS=false
SKIP_SEEDS=false
VERBOSE=false

# ═══════════════════════════════════════════════════════════════════════════════
# Helper Functions
# ═══════════════════════════════════════════════════════════════════════════════

log_info() {
    echo -e "${BLUE}ℹ️  $1${NC}"
}

log_success() {
    echo -e "${GREEN}✅ $1${NC}"
}

log_warn() {
    echo -e "${YELLOW}⚠️  $1${NC}"
}

log_error() {
    echo -e "${RED}❌ $1${NC}"
}

log_step() {
    echo -e "${CYAN}🔧 $1${NC}"
}

show_header() {
    echo ""
    echo -e "${BLUE}════════════════════════════════════════════════════════════════${NC}"
    echo -e "${BLUE}  🚀 ${PROJECT_NAME} - Setup Script${NC}"
    echo -e "${BLUE}════════════════════════════════════════════════════════════════${NC}"
    echo ""
}

show_help() {
    cat << EOF
${PROJECT_NAME} Setup Script

Usage: $0 [OPTIONS]

OPTIONS:
    --skip-deps-check     Skip dependency verification
    --skip-migrations     Skip database migrations
    --skip-seeds          Skip database seeding
    --verbose, -v         Enable verbose output
    -h, --help            Show this help message

DESCRIPTION:
    This script performs a complete setup of the ${PROJECT_NAME} development
    environment, including:
    
    1. Dependency checks (Docker, Docker Compose, Node.js, Python)
    2. Environment file creation (.env from .env.example)
    3. Docker containers startup
    4. Database migrations (Alembic + TypeORM)
    5. Database seeding (demo data)

EXAMPLES:
    $0                          # Full setup
    $0 --skip-migrations        # Setup without migrations
    $0 --skip-seeds             # Setup without demo data
    $0 --verbose                # Verbose output for debugging

EOF
}

# ═══════════════════════════════════════════════════════════════════════════════
# Dependency Checks (MNY-68)
# ═══════════════════════════════════════════════════════════════════════════════

check_docker() {
    log_step "Checking Docker installation..."
    
    if ! command -v docker &> /dev/null; then
        log_error "Docker is not installed"
        echo ""
        echo "Please install Docker:"
        echo "  Ubuntu/Debian:  sudo apt-get install docker.io"
        echo "  macOS:          brew install docker"
        echo "  Windows:        https://docs.docker.com/desktop/install/windows/"
        echo ""
        exit 1
    fi
    
    # Check Docker version (minimum 20.0)
    DOCKER_VERSION=$(docker version --format '{{.Server.Version}}' 2>/dev/null | cut -d'.' -f1)
    if [ -z "$DOCKER_VERSION" ] || [ "$DOCKER_VERSION" -lt 20 ]; then
        log_warn "Docker version may be outdated (recommended: 20.x+)"
    fi
    
    # Check if Docker daemon is running
    if ! docker info &> /dev/null; then
        log_error "Docker daemon is not running"
        echo "Please start Docker:"
        echo "  sudo systemctl start docker    (Linux)"
        echo "  open -a Docker                 (macOS)"
        exit 1
    fi
    
    log_success "Docker is installed and running"
}

check_docker_compose() {
    log_step "Checking Docker Compose..."
    
    # Check for docker compose (v2) or docker-compose (v1)
    if docker compose version &> /dev/null; then
        DOCKER_COMPOSE="docker compose"
        log_success "Docker Compose v2 found"
    elif command -v docker-compose &> /dev/null; then
        DOCKER_COMPOSE="docker-compose"
        log_success "Docker Compose v1 found"
    else
        log_error "Docker Compose is not installed"
        echo ""
        echo "Please install Docker Compose:"
        echo "  Ubuntu/Debian:  sudo apt-get install docker-compose-plugin"
        echo "  macOS:          Included with Docker Desktop"
        exit 1
    fi
    
    export DOCKER_COMPOSE
}

check_nodejs() {
    log_step "Checking Node.js..."
    
    if ! command -v node &> /dev/null; then
        log_warn "Node.js is not installed (optional for development)"
        return 0
    fi
    
    NODE_VERSION=$(node --version | cut -d'v' -f2 | cut -d'.' -f1)
    if [ "$NODE_VERSION" -lt 18 ]; then
        log_warn "Node.js version is outdated (recommended: 18.x LTS or higher)"
    else
        log_success "Node.js $(node --version) found"
    fi
    
    # Check for package managers
    if command -v pnpm &> /dev/null; then
        log_success "pnpm found"
    elif command -v npm &> /dev/null; then
        log_success "npm found"
    else
        log_warn "No package manager found (npm or pnpm recommended)"
    fi
}

check_python() {
    log_step "Checking Python..."
    
    if command -v python3 &> /dev/null; then
        PYTHON_VERSION=$(python3 --version 2>&1 | cut -d' ' -f2)
        log_success "Python ${PYTHON_VERSION} found"
    elif command -v python &> /dev/null; then
        PYTHON_VERSION=$(python --version 2>&1 | cut -d' ' -f2)
        log_success "Python ${PYTHON_VERSION} found"
    else
        log_warn "Python is not installed (optional for device simulation)"
    fi
}

check_dependencies() {
    if [ "$SKIP_DEPS_CHECK" = true ]; then
        log_warn "Skipping dependency checks"
        return 0
    fi
    
    echo ""
    log_info "Checking dependencies..."
    echo ""
    
    check_docker
    check_docker_compose
    check_nodejs
    check_python
    
    echo ""
    log_success "All required dependencies are installed!"
    echo ""
}

# ═══════════════════════════════════════════════════════════════════════════════
# Environment Setup (MNY-68)
# ═══════════════════════════════════════════════════════════════════════════════

setup_environment() {
    log_step "Setting up environment..."
    
    if [ -f "$SCRIPT_DIR/.env" ]; then
        log_success ".env file already exists"
        
        # Check if .env.example has new variables
        if [ -f "$SCRIPT_DIR/.env.example" ]; then
            local env_vars=$(grep -o '^[A-Z_]*=' "$SCRIPT_DIR/.env.example" | sort)
            local current_vars=$(grep -o '^[A-Z_]*=' "$SCRIPT_DIR/.env" 2>/dev/null | sort)
            
            local missing=$(comm -23 <(echo "$env_vars") <(echo "$current_vars"))
            if [ -n "$missing" ]; then
                log_warn ".env.example has new variables not in .env:"
                echo "$missing"
                echo ""
                read -p "Would you like to append missing variables to .env? (y/N): " append_vars
                if [ "$append_vars" = "y" ] || [ "$append_vars" = "Y" ]; then
                    echo "" >> "$SCRIPT_DIR/.env"
                    echo "# Added by setup.sh on $(date)" >> "$SCRIPT_DIR/.env"
                    for var in $missing; do
                        grep "^${var}" "$SCRIPT_DIR/.env.example" >> "$SCRIPT_DIR/.env"
                    done
                    log_success "Missing variables appended to .env"
                fi
            fi
        fi
    else
        if [ ! -f "$SCRIPT_DIR/.env.example" ]; then
            log_error ".env.example not found!"
            exit 1
        fi
        
        log_info "Creating .env from .env.example..."
        cp "$SCRIPT_DIR/.env.example" "$SCRIPT_DIR/.env"
        log_success ".env created successfully"
        
        log_warn "⚠️  IMPORTANT: Please review and edit .env before continuing!"
        log_warn "   Especially check database passwords and JWT secrets."
        echo ""
        read -p "Press Enter to continue after reviewing .env..."
    fi
    
    # Load environment variables
    set -a
    source "$SCRIPT_DIR/.env"
    set +a
}

# ═══════════════════════════════════════════════════════════════════════════════
# Docker Services
# ═══════════════════════════════════════════════════════════════════════════════

start_services() {
    log_step "Starting Docker services..."
    
    cd "$SCRIPT_DIR"
    
    # Stop any running containers first
    log_info "Stopping any running containers..."
    $DOCKER_COMPOSE down --remove-orphans 2>/dev/null || true
    
    # Pull latest images
    log_info "Pulling latest images..."
    $DOCKER_COMPOSE pull minefy-tcp-db redis 2>/dev/null || true
    
    # Build services
    log_info "Building services..."
    if [ "$VERBOSE" = true ]; then
        $DOCKER_COMPOSE build --parallel
    else
        $DOCKER_COMPOSE build --parallel > /tmp/docker-build.log 2>&1 || {
            log_error "Build failed. Check /tmp/docker-build.log"
            cat /tmp/docker-build.log
            exit 1
        }
    fi
    
    # Start services
    log_info "Starting services..."
    $DOCKER_COMPOSE up -d
    
    # Wait for database to be healthy
    log_info "Waiting for services to be healthy..."
    local max_wait=120
    local elapsed=0
    
    while [ $elapsed -lt $max_wait ]; do
        local db_healthy=$($DOCKER_COMPOSE ps minefy-tcp-db 2>/dev/null | grep -c "healthy" || echo "0")
        local redis_healthy=$($DOCKER_COMPOSE ps redis 2>/dev/null | grep -c "healthy\|Up" || echo "0")
        
        if [ "$db_healthy" -gt 0 ] && [ "$redis_healthy" -gt 0 ]; then
            log_success "All core services are healthy!"
            return 0
        fi
        
        echo "   ⏳ Waiting for database and redis... ($elapsed/$max_wait seconds)"
        sleep 5
        elapsed=$((elapsed + 5))
    done
    
    log_error "Services failed to become healthy within $max_wait seconds"
    echo ""
    $DOCKER_COMPOSE ps
    echo ""
    log_info "Database logs:"
    $DOCKER_COMPOSE logs --tail=50 minefy-tcp-db
    exit 1
}

# ═══════════════════════════════════════════════════════════════════════════════
# Database Migrations (MNY-68)
# ═══════════════════════════════════════════════════════════════════════════════

run_migrations() {
    if [ "$SKIP_MIGRATIONS" = true ]; then
        log_warn "Skipping database migrations"
        return 0
    fi
    
    log_step "Running database migrations..."
    cd "$SCRIPT_DIR"
    
    # Wait for database to be ready
    log_info "Waiting for database to accept connections..."
    local retries=30
    while [ $retries -gt 0 ]; do
        if $DOCKER_COMPOSE exec -T minefy-tcp-db pg_isready -U ${DB_USER:-minefy} -d ${DB_NAME:-minefy_tcp} &>/dev/null; then
            break
        fi
        sleep 2
        retries=$((retries - 1))
    done
    
    # Ingestor migrations (Alembic)
    log_info "Running ingestor migrations (Alembic)..."
    $DOCKER_COMPOSE run --rm minefy-tcp python -m alembic upgrade head || {
        log_warn "Ingestor migrations may have already been applied or encountered an error"
    }
    
    # Platform migrations (TypeORM)
    log_info "Running platform migrations (TypeORM)..."
    $DOCKER_COMPOSE run --rm platform node -e "
        const { DataSource } = require('typeorm');
        const path = require('path');
        
        // Try to load config from various locations
        let config;
        try {
            config = require('./dist/config/database.config').config;
        } catch (e) {
            config = {
                type: 'postgres',
                host: process.env.DB_HOST || 'minefy-tcp-db',
                port: parseInt(process.env.DB_PORT || '5432'),
                username: process.env.DB_USER || 'minefy',
                password: process.env.DB_PASSWORD || 'CHANGE_ME_USE_A_STRONG_PASSWORD',
                database: process.env.DB_NAME || 'minefy_tcp',
                entities: ['dist/**/*.entity.js'],
                migrations: ['dist/migrations/*.js'],
            };
        }
        
        const AppDataSource = new DataSource(config);
        AppDataSource.initialize()
            .then(async (ds) => {
                console.log('Running migrations...');
                await ds.runMigrations();
                console.log('Migrations completed successfully');
                await ds.destroy();
                process.exit(0);
            })
            .catch(err => {
                console.error('Migration error:', err);
                process.exit(1);
            });
    " || {
        log_warn "Platform migrations may have already been applied or encountered an error"
    }
    
    log_success "Database migrations completed"
}

# ═══════════════════════════════════════════════════════════════════════════════
# Database Seeds (MNY-68)
# ═══════════════════════════════════════════════════════════════════════════════

run_seeds() {
    if [ "$SKIP_SEEDS" = true ]; then
        log_warn "Skipping database seeds"
        return 0
    fi
    
    log_step "Seeding database..."
    cd "$SCRIPT_DIR"
    
    # Check if seeds exist
    if [ -f "$SCRIPT_DIR/platform/dist/seeds/index.js" ]; then
        $DOCKER_COMPOSE run --rm platform node -e "
            const { DataSource } = require('typeorm');
            let config;
            try {
                config = require('./dist/config/database.config').config;
            } catch (e) {
                config = {
                    type: 'postgres',
                    host: process.env.DB_HOST || 'minefy-tcp-db',
                    port: parseInt(process.env.DB_PORT || '5432'),
                    username: process.env.DB_USER || 'minefy',
                    password: process.env.DB_PASSWORD || 'CHANGE_ME_USE_A_STRONG_PASSWORD',
                    database: process.env.DB_NAME || 'minefy_tcp',
                    entities: ['dist/**/*.entity.js'],
                };
            }
            
            const AppDataSource = new DataSource(config);
            AppDataSource.initialize()
                .then(async (ds) => {
                    try {
                        const { runSeeds } = require('./dist/seeds');
                        await runSeeds(ds);
                        console.log('Seeding completed');
                    } catch (err) {
                        console.log('No seeds to run or error:', err.message);
                    }
                    await ds.destroy();
                    process.exit(0);
                })
                .catch(err => {
                    console.error('Seeding error:', err);
                    process.exit(0);
                });
        " 2>/dev/null || log_warn "Seed script not available or already applied"
    else
        log_warn "Seed files not found, skipping"
    fi
    
    log_success "Database seeding completed"
}

# ═══════════════════════════════════════════════════════════════════════════════
# Verification
# ═══════════════════════════════════════════════════════════════════════════════

verify_setup() {
    log_step "Verifying setup..."
    cd "$SCRIPT_DIR"
    
    # Check service health
    echo ""
    log_info "Service Status:"
    $DOCKER_COMPOSE ps
    echo ""
    
    # Count tables
    local table_count=$($DOCKER_COMPOSE exec -T minefy-tcp-db psql -U ${DB_USER:-minefy} -d ${DB_NAME:-minefy_tcp} -t -c "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='public';" 2>/dev/null | xargs)
    
    if [ -n "$table_count" ] && [ "$table_count" -gt 0 ] 2>/dev/null; then
        log_success "Database has $table_count tables"
    else
        log_warn "Could not verify database table count"
    fi
    
    # Test TCP port
    if nc -z localhost ${TCP_PORT:-9281} 2>/dev/null; then
        log_success "TCP Ingestor is listening on port ${TCP_PORT:-9281}"
    else
        log_warn "TCP Ingestor port ${TCP_PORT:-9281} is not yet available (may need more time)"
    fi
    
    # Test Platform API
    if curl -s http://localhost:${PLATFORM_PORT:-3000}/health > /dev/null 2>&1 || \
       curl -s http://localhost:${PLATFORM_PORT:-3000}/graphql > /dev/null 2>&1; then
        log_success "Platform API is responding on port ${PLATFORM_PORT:-3000}"
    else
        log_warn "Platform API may still be starting on port ${PLATFORM_PORT:-3000}"
    fi
}

# ═══════════════════════════════════════════════════════════════════════════════
# Main
# ═══════════════════════════════════════════════════════════════════════════════

main() {
    # Parse arguments
    while [[ $# -gt 0 ]]; do
        case $1 in
            --skip-deps-check)
                SKIP_DEPS_CHECK=true
                shift
                ;;
            --skip-migrations)
                SKIP_MIGRATIONS=true
                shift
                ;;
            --skip-seeds)
                SKIP_SEEDS=true
                shift
                ;;
            --verbose|-v)
                VERBOSE=true
                shift
                ;;
            -h|--help)
                show_help
                exit 0
                ;;
            *)
                log_error "Unknown option: $1"
                show_help
                exit 1
                ;;
        esac
    done
    
    show_header
    
    # Run setup steps
    check_dependencies
    setup_environment
    start_services
    run_migrations
    run_seeds
    verify_setup
    
    # Show success message
    echo ""
    echo -e "${GREEN}════════════════════════════════════════════════════════════════${NC}"
    echo -e "${GREEN}  🎉 Setup complete!${NC}"
    echo -e "${GREEN}════════════════════════════════════════════════════════════════${NC}"
    echo ""
    log_info "Services available at:"
    echo "  🌐 TCP Ingestor:  tcp://localhost:${TCP_PORT:-9281}"
    echo "  🌐 Platform API:  http://localhost:${PLATFORM_PORT:-3000}"
    echo "  🌐 Web Dashboard: http://localhost:${WEB_PORT:-3001}"
    echo "  🗄️  PostgreSQL:    localhost:${DB_EXTERNAL_PORT:-5433}"
    echo "  ⚡ Redis:         localhost:${REDIS_PORT:-6379}"
    echo ""
    log_info "Useful commands:"
    echo "  📋 View logs:     docker-compose logs -f"
    echo "  🛑 Stop all:      docker-compose down"
    echo "  🧹 Reset:         ./reset.sh"
    echo "  📡 Simulate:      python ingestor/scripts/simulate_device.py"
    echo "  💾 Backup:        ./scripts/db-backup.sh backup"
    echo ""
    log_success "Happy coding! 🚀"
    echo ""
}

main "$@"
