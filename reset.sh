#!/bin/bash
# ═══════════════════════════════════════════════════════════════════════════════
# reset.sh - Environment Reset Script
# MNY-66: Complete environment reset with options
# ═══════════════════════════════════════════════════════════════════════════════

set -e

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color

# Configuration
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="${SCRIPT_DIR}"

# Default values
FULL_RESET=false
KEEP_BACKUP=true
SKIP_CONFIRM=false
RESTART_AFTER=true

# Help
show_help() {
    cat << EOF
Minefy TCP - Environment Reset Script

Usage: $0 [OPTIONS]

Options:
    --full              Full reset including images and volumes
    --no-backup         Skip automatic backup before reset
    --force             Skip confirmation prompts
    --no-restart        Don't restart services after reset
    -h, --help          Show this help message

Reset Levels:
    Default             Stop containers, remove containers and networks
    --full              + Remove volumes, images, and build cache

Examples:
    $0                          # Standard reset (containers only)
    $0 --full                   # Complete reset (everything)
    $0 --full --no-backup       # Full reset without backup
    $0 --force                  # Skip confirmation

⚠️  WARNING: This will DELETE data! Use with caution.

EOF
}

# Header
show_header() {
    echo -e "${RED}═══════════════════════════════════════════════════════════${NC}"
    echo -e "${RED}  ⚠️  ENVIRONMENT RESET${NC}"
    echo -e "${RED}═══════════════════════════════════════════════════════════${NC}"
    echo ""
}

# Parse arguments
while [[ $# -gt 0 ]]; do
    case $1 in
        --full)
            FULL_RESET=true
            shift
            ;;
        --no-backup)
            KEEP_BACKUP=false
            shift
            ;;
        --force)
            SKIP_CONFIRM=true
            shift
            ;;
        --no-restart)
            RESTART_AFTER=false
            shift
            ;;
        -h|--help)
            show_help
            exit 0
            ;;
        *)
            echo -e "${RED}Unknown option: $1${NC}"
            show_help
            exit 1
            ;;
    esac
done

# Confirmation
confirm_reset() {
    if [ "$SKIP_CONFIRM" = true ]; then
        return 0
    fi
    
    show_header
    
    echo -e "${YELLOW}This will reset your Docker environment:${NC}"
    echo ""
    echo -e "  • Stop all running containers"
    echo -e "  • Remove containers"
    echo -e "  • Remove networks"
    
    if [ "$FULL_RESET" = true ]; then
        echo -e "  • ${RED}REMOVE all volumes (DATA WILL BE LOST!)${NC}"
        echo -e "  • ${RED}Remove built images${NC}"
        echo -e "  • ${RED}Clear build cache${NC}"
    else
        echo -e "  • Keep volumes (data preserved)"
    fi
    
    if [ "$KEEP_BACKUP" = true ] && [ "$FULL_RESET" = true ]; then
        echo -e "  • Create backup before reset"
    fi
    
    echo ""
    echo -e "${BLUE}Project:${NC} ${PROJECT_DIR}"
    echo ""
    
    if [ "$FULL_RESET" = true ]; then
        read -p "Type 'RESET-EVERYTHING' to confirm: " confirm
        if [ "$confirm" != "RESET-EVERYTHING" ]; then
            echo -e "${YELLOW}Aborted.${NC}"
            exit 0
        fi
    else
        read -p "Are you sure? (y/N): " confirm
        if [ "$confirm" != "y" ] && [ "$confirm" != "Y" ]; then
            echo -e "${YELLOW}Aborted.${NC}"
            exit 0
        fi
    fi
}

# Create backup
backup_data() {
    if [ "$KEEP_BACKUP" = false ]; then
        return 0
    fi
    
    if [ "$FULL_RESET" = false ]; then
        return 0
    fi
    
    echo -e "${BLUE}💾 Creating pre-reset backup...${NC}"
    
    local backup_script="${SCRIPT_DIR}/scripts/db-backup.sh"
    if [ -f "$backup_script" ]; then
        bash "$backup_script" backup || {
            echo -e "${YELLOW}⚠️  Backup failed, continuing with reset...${NC}"
            read -p "Continue anyway? (y/N): " continue
            if [ "$continue" != "y" ] && [ "$continue" != "Y" ]; then
                exit 0
            fi
        }
    else
        echo -e "${YELLOW}⚠️  Backup script not found, skipping backup${NC}"
    fi
    echo ""
}

# Stop services
stop_services() {
    echo -e "${BLUE}🛑 Stopping services...${NC}"
    cd "$PROJECT_DIR"
    docker-compose down --remove-orphans 2>/dev/null || true
    echo -e "${GREEN}✅ Services stopped${NC}"
    echo ""
}

# Remove volumes
remove_volumes() {
    if [ "$FULL_RESET" = false ]; then
        return 0
    fi
    
    echo -e "${BLUE}🗑️  Removing volumes...${NC}"
    
    # Remove named volumes
    docker volume rm minefy-tcp_pgdata 2>/dev/null || true
    docker volume rm minefy-tcp_redis-data 2>/dev/null || true
    docker volume rm minefy-tcp_nginx-cache 2>/dev/null || true
    
    echo -e "${GREEN}✅ Volumes removed${NC}"
    echo ""
}

# Remove images
remove_images() {
    if [ "$FULL_RESET" = false ]; then
        return 0
    fi
    
    echo -e "${BLUE}🗑️  Removing project images...${NC}"
    
    # Get project images
    local images=$(docker images --filter "reference=minefy-*" --format "{{.Repository}}:{{.Tag}}" 2>/dev/null || true)
    
    if [ -n "$images" ]; then
        echo "$images" | xargs -r docker rmi -f 2>/dev/null || true
    fi
    
    # Remove dangling images
    docker image prune -f > /dev/null 2>&1 || true
    
    echo -e "${GREEN}✅ Images removed${NC}"
    echo ""
}

# Clean build cache
clean_cache() {
    if [ "$FULL_RESET" = false ]; then
        return 0
    fi
    
    echo -e "${BLUE}🧹 Cleaning build cache...${NC}"
    docker builder prune -f > /dev/null 2>&1 || true
    echo -e "${GREEN}✅ Build cache cleaned${NC}"
    echo ""
}

# System cleanup (optional)
system_cleanup() {
    if [ "$FULL_RESET" = false ]; then
        return 0
    fi
    
    echo -e "${BLUE}🧹 System cleanup...${NC}"
    docker system prune -f --volumes > /dev/null 2>&1 || true
    echo -e "${GREEN}✅ System cleaned${NC}"
    echo ""
}

# Restart services
restart_services() {
    if [ "$RESTART_AFTER" = false ]; then
        return 0
    fi
    
    echo -e "${BLUE}🚀 Restarting services...${NC}"
    cd "$PROJECT_DIR"
    docker-compose up -d
    echo ""
    echo -e "${GREEN}✅ Services restarted${NC}"
    echo ""
    echo -e "Check status: ${YELLOW}docker-compose ps${NC}"
    echo -e "View logs: ${YELLOW}docker-compose logs -f${NC}"
}

# Show summary
show_summary() {
    echo -e "${GREEN}═══════════════════════════════════════════════════════════${NC}"
    echo -e "${GREEN}  ✅ Environment reset complete!${NC}"
    echo -e "${GREEN}═══════════════════════════════════════════════════════════${NC}"
    echo ""
    
    if [ "$FULL_RESET" = true ]; then
        echo -e "${YELLOW}Remember to:${NC}"
        echo -e "  ${BLUE}•${NC} Run setup: ${CYAN}./scripts/db-setup.sh${NC}"
        echo -e "  ${BLUE}•${NC} Or restore from backup: ${CYAN}./scripts/db-backup.sh restore -f <file>${NC}"
    fi
    echo ""
}

# Main
main() {
    confirm_reset
    backup_data
    stop_services
    remove_volumes
    remove_images
    clean_cache
    system_cleanup
    restart_services
    show_summary
}

main "$@"
