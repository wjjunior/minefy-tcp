#!/bin/bash
# ─────────────────────────────────────────────────────
# reset.sh - Reset Development Environment
# MNY-70: Reset script to clean all data
# ─────────────────────────────────────────────────────

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

echo "⚠️  Minefy TCP - Environment Reset"
echo "================================================"
echo ""
echo "This will:"
echo "  - Stop all containers"
echo "  - Remove all containers and networks"
echo "  - Delete all volumes (PostgreSQL, Redis data)"
echo "  - Remove built images"
echo ""
read -p "Are you sure? Type 'yes' to continue: " -r
echo

if [[ ! $REPLY =~ ^yes$ ]]; then
    echo "Cancelled."
    exit 0
fi

echo "🛑 Stopping containers..."
docker-compose down || true

echo ""
echo "🗑️  Removing volumes..."
docker-compose down -v

echo ""
echo "🧹 Removing images..."
docker-compose down --rmi local || true

echo ""
echo "✅ Reset complete!"
echo ""
echo "📝 To start fresh:"
echo "   ./setup.sh"
echo ""
