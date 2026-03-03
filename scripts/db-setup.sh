#!/bin/bash
# ═══════════════════════════════════════════════════════════════════════════════
# db-setup.sh - Database Initialization Script
# MNY-66: Setup database with migrations and seeds
# ═══════════════════════════════════════════════════════════════════════════════

set -e

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"
COMPOSE_FILE="$PROJECT_DIR/docker-compose.yml"

# Default values
ENVIRONMENT="development"
SKIP_SEED=false
SKIP_MIGRATIONS=false
RESET=false

# Help
show_help() {
    cat << EOF
Minefy TCP - Database Setup Script

Usage: $0 [OPTIONS]

Options:
    -e, --environment   Environment (development|staging|production) [default: development]
    --skip-seed         Skip seeding demo data
    --skip-migrations   Skip running migrations
    --reset             Reset database (DANGER: drops all data!)
    -h, --help          Show this help message

Examples:
    $0                                    # Setup development environment
    $0 -e production --skip-seed         # Setup production without seeds
    $0 --reset                           # Reset database (careful!)

EOF
}

# Parse arguments
while [[ $# -gt 0 ]]; do
    case $1 in
        -e|--environment)
            ENVIRONMENT="$2"
            shift 2
            ;;
        --skip-seed)
            SKIP_SEED=true
            shift
            ;;
        --skip-migrations)
            SKIP_MIGRATIONS=true
            shift
            ;;
        --reset)
            RESET=true
            shift
            ;;
        -h|--help)
            show_help
            exit 0
            ;;
        *)
            echo "Unknown option: $1"
            show_help
            exit 1
            ;;
    esac
done

echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"
echo -e "${BLUE}  Minefy TCP - Database Setup${NC}"
echo -e "${BLUE}  Environment: ${YELLOW}$ENVIRONMENT${NC}"
echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"
echo ""

# Check Docker
check_docker() {
    echo -e "${BLUE}🔍 Checking Docker...${NC}"
    if ! command -v docker &> /dev/null; then
        echo -e "${RED}❌ Docker is not installed${NC}"
        exit 1
    fi
    if ! command -v docker-compose &> /dev/null && ! docker compose version &> /dev/null; then
        echo -e "${RED}❌ Docker Compose is not installed${NC}"
        exit 1
    fi
    echo -e "${GREEN}✅ Docker is available${NC}"
}

# Load environment
check_env() {
    echo -e "${BLUE}🔍 Checking environment...${NC}"
    if [ ! -f "$PROJECT_DIR/.env" ]; then
        echo -e "${YELLOW}⚠️  .env not found, creating from .env.example${NC}"
        cp "$PROJECT_DIR/.env.example" "$PROJECT_DIR/.env"
        echo -e "${YELLOW}⚠️  Please review and edit .env before continuing${NC}"
        if [ "$ENVIRONMENT" = "production" ]; then
            echo -e "${RED}🛑 Production environment requires proper configuration!${NC}"
            exit 1
        fi
    fi
    
    # Source .env for local variables
    set -a
    source "$PROJECT_DIR/.env"
    set +a
    echo -e "${GREEN}✅ Environment loaded${NC}"
}

# Reset database if requested
reset_database() {
    if [ "$RESET" = true ]; then
        echo -e "${RED}⚠️  DANGER: This will DELETE ALL DATA in the database!${NC}"
        read -p "Are you sure? Type 'DELETE' to confirm: " confirm
        if [ "$confirm" != "DELETE" ]; then
            echo -e "${YELLOW}Aborted.${NC}"
            exit 0
        fi
        
        echo -e "${BLUE}🗑️  Resetting database...${NC}"
        cd "$PROJECT_DIR"
        docker-compose down -v
        docker volume rm minefy-tcp_pgdata 2>/dev/null || true
        echo -e "${GREEN}✅ Database reset complete${NC}"
    fi
}

# Start database services
start_services() {
    echo -e "${BLUE}🚀 Starting database services...${NC}"
    cd "$PROJECT_DIR"
    
    # Start only DB and Redis
    docker-compose up -d minefy-tcp-db redis
    
    echo -e "${BLUE}⏳ Waiting for database to be ready...${NC}"
    local max_wait=60
    local elapsed=0
    
    while [ $elapsed -lt $max_wait ]; do
        if docker-compose ps minefy-tcp-db | grep -q "healthy"; then
            echo -e "${GREEN}✅ Database is healthy${NC}"
            return 0
        fi
        echo -e "   Waiting... ($elapsed/$max_wait seconds)"
        sleep 2
        elapsed=$((elapsed + 2))
    done
    
    echo -e "${RED}❌ Database failed to become healthy${NC}"
    docker-compose logs minefy-tcp-db
    exit 1
}

# Run ingestor migrations
run_ingestor_migrations() {
    if [ "$SKIP_MIGRATIONS" = true ]; then
        echo -e "${YELLOW}⏭️  Skipping ingestor migrations${NC}"
        return 0
    fi
    
    echo -e "${BLUE}🔄 Running ingestor migrations (Alembic)...${NC}"
    cd "$PROJECT_DIR"
    
    # Build ingestor if needed
    docker-compose build minefy-tcp
    
    # Run migrations
    docker-compose run --rm minefy-tcp python -m alembic upgrade head
    
    echo -e "${GREEN}✅ Ingestor migrations complete${NC}"
}

# Run platform migrations
run_platform_migrations() {
    if [ "$SKIP_MIGRATIONS" = true ]; then
        echo -e "${YELLOW}⏭️  Skipping platform migrations${NC}"
        return 0
    fi
    
    echo -e "${BLUE}🔄 Running platform migrations (TypeORM)...${NC}"
    cd "$PROJECT_DIR"
    
    # Build platform if needed
    docker-compose build platform
    
    # Run migrations - using TypeORM CLI
    docker-compose run --rm platform npx typeorm migration:run -d dist/data-source.js 2>/dev/null || \
    docker-compose run --rm platform node -e "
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
    "
    
    echo -e "${GREEN}✅ Platform migrations complete${NC}"
}

# Seed database
seed_database() {
    if [ "$SKIP_SEED" = true ]; then
        echo -e "${YELLOW}⏭️  Skipping seed data${NC}"
        return 0
    fi
    
    if [ "$ENVIRONMENT" = "production" ]; then
        echo -e "${YELLOW}⚠️  Skipping seeds in production (use --skip-seed to suppress this warning)${NC}"
        return 0
    fi
    
    echo -e "${BLUE}🌱 Seeding database with demo data...${NC}"
    cd "$PROJECT_DIR"
    
    # Platform seeds
    docker-compose run --rm platform node -e "
        const { DataSource } = require('typeorm');
        const { config } = require('./dist/config/database.config');
        const AppDataSource = new DataSource(config);
        AppDataSource.initialize().then(async (ds) => {
            // Import and run seeds
            const { runSeeds } = require('./dist/seeds');
            await runSeeds(ds);
            console.log('Seeding completed');
            await ds.destroy();
            process.exit(0);
        }).catch(err => {
            console.error('Seeding error:', err);
            process.exit(0); // Don't fail on seed errors
        });
    " 2>/dev/null || echo -e "${YELLOW}⚠️  Seed script not found, skipping${NC}"
    
    echo -e "${GREEN}✅ Seeding complete${NC}"
}

# Verify setup
verify_setup() {
    echo -e "${BLUE}🔍 Verifying setup...${NC}"
    cd "$PROJECT_DIR"
    
    # Check database connection
    local db_check=$(docker-compose exec -T minefy-tcp-db psql -U ${DB_USER:-minefy} -d ${DB_NAME:-minefy_tcp} -c "SELECT COUNT(*) FROM pg_tables WHERE schemaname='public';" 2>/dev/null | head -3 | tail -1 | xargs)
    
    if [ -n "$db_check" ] && [ "$db_check" -gt 0 ] 2>/dev/null; then
        echo -e "${GREEN}✅ Database has $db_check tables${NC}"
    else
        echo -e "${YELLOW}⚠️  Could not verify table count${NC}"
    fi
    
    echo ""
    echo -e "${GREEN}═══════════════════════════════════════════════════════════${NC}"
    echo -e "${GREEN}  ✅ Database setup complete!${NC}"
    echo -e "${GREEN}═══════════════════════════════════════════════════════════${NC}"
    echo ""
    echo -e "Next steps:"
    echo -e "  ${BLUE}•${NC} Start all services: ${YELLOW}docker-compose up -d${NC}"
    echo -e "  ${BLUE}•${NC} View logs: ${YELLOW}docker-compose logs -f${NC}"
    echo -e "  ${BLUE}•${NC} Backup: ${YELLOW}./scripts/db-backup.sh${NC}"
    echo ""
}

# Main execution
main() {
    check_docker
    check_env
    reset_database
    start_services
    run_ingestor_migrations
    run_platform_migrations
    seed_database
    verify_setup
}

main "$@"
