#!/bin/bash
# ═══════════════════════════════════════════════════════════════════════════════
# setup.sh - Minefy TCP Development Environment Setup
# MNY-68: Initial setup script (Legacy - redirects to db-setup.sh)
# ═══════════════════════════════════════════════════════════════════════════════

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

echo "🚀 Minefy TCP - Development Environment Setup"
echo "════════════════════════════════════════════════"
echo ""

# Check if Docker is installed
if ! command -v docker &> /dev/null; then
    echo "❌ Docker is not installed. Please install Docker first."
    exit 1
fi

if ! command -v docker-compose &> /dev/null && ! docker compose version &> /dev/null; then
    echo "❌ Docker Compose is not installed. Please install Docker Compose first."
    exit 1
fi

# Check if .env exists, if not copy from .env.example
if [ ! -f "$SCRIPT_DIR/.env" ]; then
    echo "📝 Creating .env from .env.example..."
    cp "$SCRIPT_DIR/.env.example" "$SCRIPT_DIR/.env"
    echo "⚠️  Please edit .env and set secure passwords before running in production!"
    echo ""
fi

# Check if new scripts exist
if [ -f "$SCRIPT_DIR/scripts/db-setup.sh" ]; then
    echo "✅ Using new db-setup.sh script..."
    echo ""
    exec "$SCRIPT_DIR/scripts/db-setup.sh" "$@"
else
    echo "⚠️  New scripts not found, using legacy setup..."
    echo ""
    
    cd "$SCRIPT_DIR"
    
    # Stop any running containers
    echo "🛑 Stopping any running containers..."
    docker-compose down --remove-orphans 2>/dev/null || true
    
    # Pull latest images
    echo ""
    echo "📦 Pulling latest base images..."
    docker-compose pull minefy-tcp-db redis 2>/dev/null || true
    
    # Build services
    echo ""
    echo "🔨 Building services..."
    docker-compose build --parallel
    
    # Start services
    echo ""
    echo "🚀 Starting services..."
    docker-compose up -d
    
    # Wait for services to be healthy
    echo ""
    echo "⏳ Waiting for services to be healthy..."
    sleep 5
    
    MAX_WAIT=90
    ELAPSED=0
    while [ $ELAPSED -lt $MAX_WAIT ]; do
        UNHEALTHY=$(docker-compose ps --format "{{.Service}}: {{.Status}}" 2>/dev/null | grep -c "unhealthy" || echo "0")
        if [ "$UNHEALTHY" -gt 0 ]; then
            echo "   Still waiting... ($ELAPSED/$MAX_WAIT seconds)"
            sleep 5
            ELAPSED=$((ELAPSED + 5))
        else
            HEALTHY=$(docker-compose ps --format "{{.Status}}" 2>/dev/null | grep -c "healthy" || echo "0")
            if [ "$HEALTHY" -ge 3 ]; then
                break
            fi
            echo "   Waiting for services... ($ELAPSED/$MAX_WAIT seconds)"
            sleep 5
            ELAPSED=$((ELAPSED + 5))
        fi
    done
    
    # Show status
    echo ""
    echo "📊 Service Status:"
    docker-compose ps
    
    echo ""
    echo "════════════════════════════════════════════════"
    echo "✅ Setup complete!"
    echo "════════════════════════════════════════════════"
    echo ""
    echo "🌐 Services available at:"
    echo "   - TCP Ingestor:  tcp://localhost:9281"
    echo "   - Platform API:  http://localhost:3000"
    echo "   - Web Dashboard: http://localhost:3001"
    echo "   - PostgreSQL:    localhost:5433 (host only)"
    echo "   - Redis:         localhost:6379 (host only)"
    echo ""
    echo "📝 Next steps:"
    echo "   - Run './simulate_device.py' to test TCP ingestion"
    echo "   - Check logs: docker-compose logs -f"
    echo "   - Stop all: docker-compose down"
    echo "   - Reset data: ./reset.sh"
    echo "   - Backup: ./scripts/db-backup.sh backup"
    echo ""
fi
