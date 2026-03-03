#!/bin/bash
# ═══════════════════════════════════════════════════════════════════════════════
# reset.sh - Environment Reset Script
# MNY-70: Complete environment reset with --soft and --hard options
# ═══════════════════════════════════════════════════════════════════════════════

set -e

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
MAGENTA='\033[0;35m'
NC='\033[0m' # No Color

# Configuration
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="${SCRIPT_DIR}"

# Default values
MODE="soft"  # soft, hard, or full
KEEP_BACKUP=true
SKIP_CONFIRM=false
RESTART_AFTER=true
REMOVE_IMAGES=false
REMOVE_VOLUMES=false
CLEAN_BUILD_CACHE=false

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

log_danger() {
    echo -e "${MAGENTA}☠️  $1${NC}"
}

# ═══════════════════════════════════════════════════════════════════════════════
# Help
# ═══════════════════════════════════════════════════════════════════════════════

show_help() {
    cat << EOF
Minefy TCP - Environment Reset Script

Usage: $0 [OPTIONS]

RESET MODES:
    --soft              Soft reset (default) - Stop containers, keep all data
    --hard              Hard reset - Stop containers, remove volumes, lose all data
    --full              Full reset - Everything in --hard + remove images and cache

OPTIONS:
    --no-backup         Skip automatic backup before hard/full reset
    --force             Skip confirmation prompts
    --no-restart        Don't restart services after reset
    -h, --help          Show this help message

DESCRIPTION:
    ─────────────────────────────────────────────────────────────────────────
    SOFT RESET (--soft):
      • Stop all running containers
      • Remove containers and networks
      • ✅ KEEP all volumes (database data preserved)
      • ✅ KEEP all images
      • ✅ KEEP build cache
      • Use when: You want to restart services with clean state

    HARD RESET (--hard):
      • Stop all running containers
      • Remove containers and networks
      • 🗑️  REMOVE all volumes (DATABASE DATA WILL BE LOST!)
      • 🗑️  Remove database and redis data
      • ✅ KEEP images and build cache
      • Use when: You want a clean database state

    FULL RESET (--full):
      • Everything in HARD reset
      • 🗑️  REMOVE all project images
      • 🗑️  CLEAR build cache
      • 🗑️  System prune (dangling images, networks)
      • Use when: You want to completely start fresh
    ─────────────────────────────────────────────────────────────────────────

EXAMPLES:
    $0                          # Soft reset (default)
    $0 --soft                   # Same as above
    $0 --hard                   # Hard reset with backup
    $0 --hard --no-backup       # Hard reset without backup
    $0 --full --force           # Full reset without confirmation
    $0 --soft --no-restart      # Soft reset, don't restart services

⚠️  WARNING: --hard and --full will DELETE DATA! Use with caution.

EOF
}

# ═══════════════════════════════════════════════════════════════════════════════
# Parse Arguments
# ═══════════════════════════════════════════════════════════════════════════════

parse_arguments() {
    while [[ $# -gt 0 ]]; do
        case $1 in
            --soft)
                MODE="soft"
                shift
                ;;
            --hard)
                MODE="hard"
                REMOVE_VOLUMES=true
                shift
                ;;
            --full)
                MODE="full"
                REMOVE_VOLUMES=true
                REMOVE_IMAGES=true
                CLEAN_BUILD_CACHE=true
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
                log_error "Unknown option: $1"
                show_help
                exit 1
                ;;
        esac
    done
}

# ═══════════════════════════════════════════════════════════════════════════════
# Header & Confirmation
# ═══════════════════════════════════════════════════════════════════════════════

show_header() {
    echo ""
    case $MODE in
        soft)
            echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"
            echo -e "${BLUE}  🔄 SOFT RESET${NC}"
            echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"
            ;;
        hard)
            echo -e "${YELLOW}═══════════════════════════════════════════════════════════${NC}"
            echo -e "${YELLOW}  ⚠️  HARD RESET${NC}"
            echo -e "${YELLOW}═══════════════════════════════════════════════════════════${NC}"
            ;;
        full)
            echo -e "${MAGENTA}═══════════════════════════════════════════════════════════${NC}"
            echo -e "${MAGENTA}  ☠️  FULL RESET${NC}"
            echo -e "${MAGENTA}═══════════════════════════════════════════════════════════${NC}"
            ;;
    esac
    echo ""
}

show_summary() {
    echo "This will reset your Docker environment:"
    echo ""
    
    # Always applied
    echo -e "  • ${BLUE}Stop all running containers${NC}"
    echo -e "  • ${BLUE}Remove containers${NC}"
    echo -e "  • ${BLUE}Remove networks${NC}"
    
    # Mode-specific actions
    if [ "$REMOVE_VOLUMES" = true ]; then
        echo -e "  • ${RED}🗑️  REMOVE all volumes (DATA WILL BE LOST!)${NC}"
        echo -e "  • ${RED}🗑️  DELETE database data${NC}"
    else
        echo -e "  • ${GREEN}✅ KEEP volumes (data preserved)${NC}"
    fi
    
    if [ "$REMOVE_IMAGES" = true ]; then
        echo -e "  • ${RED}🗑️  REMOVE built images${NC}"
    else
        echo -e "  • ${GREEN}✅ KEEP images${NC}"
    fi
    
    if [ "$CLEAN_BUILD_CACHE" = true ]; then
        echo -e "  • ${RED}🗑️  CLEAR build cache${NC}"
    else
        echo -e "  • ${GREEN}✅ KEEP build cache${NC}"
    fi
    
    if [ "$KEEP_BACKUP" = true ] && [ "$REMOVE_VOLUMES" = true ]; then
        echo -e "  • ${BLUE}💾 Create backup before reset${NC}"
    fi
    
    if [ "$RESTART_AFTER" = true ]; then
        echo -e "  • ${BLUE}🚀 Restart services after reset${NC}"
    else
        echo -e "  • ${YELLOW}⏸️  Do NOT restart services${NC}"
    fi
    
    echo ""
    echo -e "${CYAN}Project:${NC} ${PROJECT_DIR}"
    echo ""
}

confirm_reset() {
    if [ "$SKIP_CONFIRM" = true ]; then
        return 0
    fi
    
    show_header
    show_summary
    
    case $MODE in
        soft)
            read -p "Are you sure? (y/N): " confirm
            if [ "$confirm" != "y" ] && [ "$confirm" != "Y" ]; then
                log_warn "Aborted."
                exit 0
            fi
            ;;
        hard)
            log_danger "⚠️  WARNING: This will DELETE ALL DATABASE DATA!"
            echo ""
            read -p "Type 'DELETE-DATA' to confirm: " confirm
            if [ "$confirm" != "DELETE-DATA" ]; then
                log_warn "Aborted."
                exit 0
            fi
            ;;
        full)
            log_danger "⚠️  WARNING: This will DELETE EVERYTHING including images!"
            echo ""
            read -p "Type 'NUKE-EVERYTHING' to confirm: " confirm
            if [ "$confirm" != "NUKE-EVERYTHING" ]; then
                log_warn "Aborted."
                exit 0
            fi
            ;;
    esac
}

# ═══════════════════════════════════════════════════════════════════════════════
# Backup
# ═══════════════════════════════════════════════════════════════════════════════

create_backup() {
    if [ "$KEEP_BACKUP" = false ]; then
        log_warn "Skipping backup (--no-backup specified)"
        return 0
    fi
    
    if [ "$REMOVE_VOLUMES" = false ]; then
        # No need for backup in soft mode
        return 0
    fi
    
    log_step "Creating pre-reset backup..."
    
    local backup_script="${SCRIPT_DIR}/scripts/db-backup.sh"
    if [ -f "$backup_script" ]; then
        bash "$backup_script" backup || {
            log_warn "Backup failed!"
            read -p "Continue anyway? (y/N): " continue
            if [ "$continue" != "y" ] && [ "$continue" != "Y" ]; then
                exit 0
            fi
        }
    else
        log_warn "Backup script not found at $backup_script"
        log_info "To backup manually later, run: ./scripts/db-backup.sh backup"
        echo ""
        read -p "Continue without backup? (y/N): " continue
        if [ "$continue" != "y" ] && [ "$continue" != "Y" ]; then
            exit 0
        fi
    fi
    echo ""
}

# ═══════════════════════════════════════════════════════════════════════════════
# Reset Operations
# ═══════════════════════════════════════════════════════════════════════════════

stop_services() {
    log_step "Stopping services..."
    cd "$PROJECT_DIR"
    
    # Determine which docker compose command to use
    if docker compose version &> /dev/null; then
        DOCKER_COMPOSE="docker compose"
    elif command -v docker-compose &> /dev/null; then
        DOCKER_COMPOSE="docker-compose"
    else
        log_error "Docker Compose not found"
        exit 1
    fi
    
    $DOCKER_COMPOSE down --remove-orphans 2>/dev/null || true
    log_success "Services stopped"
    echo ""
}

remove_volumes() {
    if [ "$REMOVE_VOLUMES" = false ]; then
        log_info "Keeping volumes (soft mode)"
        return 0
    fi
    
    log_step "Removing volumes..."
    
    # Remove project-specific volumes
    docker volume rm minefy-tcp_pgdata 2>/dev/null || true
    docker volume rm minefy-tcp_redis-data 2>/dev/null || true
    docker volume rm minefy-tcp_nginx-cache 2>/dev/null || true
    
    # Also try to remove any dangling volumes
    docker volume prune -f > /dev/null 2>&1 || true
    
    log_success "Volumes removed"
    echo ""
}

remove_images() {
    if [ "$REMOVE_IMAGES" = false ]; then
        return 0
    fi
    
    log_step "Removing project images..."
    
    # Get project images
    local images=$(docker images --filter "reference=minefy-*" --format "{{.Repository}}:{{.Tag}}" 2>/dev/null || true)
    
    if [ -n "$images" ]; then
        echo "$images" | xargs -r docker rmi -f 2>/dev/null || true
    fi
    
    # Remove dangling images
    docker image prune -f > /dev/null 2>&1 || true
    
    log_success "Images removed"
    echo ""
}

clean_build_cache() {
    if [ "$CLEAN_BUILD_CACHE" = false ]; then
        return 0
    fi
    
    log_step "Cleaning build cache..."
    docker builder prune -f > /dev/null 2>&1 || true
    log_success "Build cache cleaned"
    echo ""
}

system_cleanup() {
    if [ "$MODE" != "full" ]; then
        return 0
    fi
    
    log_step "Performing system cleanup..."
    docker system prune -f --volumes > /dev/null 2>&1 || true
    log_success "System cleaned"
    echo ""
}

restart_services() {
    if [ "$RESTART_AFTER" = false ]; then
        log_info "Skipping service restart (--no-restart specified)"
        return 0
    fi
    
    log_step "Restarting services..."
    cd "$PROJECT_DIR"
    $DOCKER_COMPOSE up -d
    echo ""
    log_success "Services restarted"
    echo ""
    log_info "Check status: ${CYAN}docker-compose ps${NC}"
    log_info "View logs:    ${CYAN}docker-compose logs -f${NC}"
}

# ═══════════════════════════════════════════════════════════════════════════════
# Summary
# ═══════════════════════════════════════════════════════════════════════════════

show_final_summary() {
    echo ""
    case $MODE in
        soft)
            echo -e "${GREEN}═══════════════════════════════════════════════════════════${NC}"
            echo -e "${GREEN}  ✅ Soft reset complete!${NC}"
            echo -e "${GREEN}═══════════════════════════════════════════════════════════${NC}"
            echo ""
            log_info "Your data is preserved. Services are restarting."
            ;;
        hard)
            echo -e "${YELLOW}═══════════════════════════════════════════════════════════${NC}"
            echo -e "${YELLOW}  ✅ Hard reset complete!${NC}"
            echo -e "${YELLOW}═══════════════════════════════════════════════════════════${NC}"
            echo ""
            log_warn "All data has been deleted!"
            echo ""
            log_info "Next steps:"
            echo -e "  ${BLUE}1.${NC} Run migrations: ${CYAN}./scripts/db-setup.sh${NC}"
            if [ "$KEEP_BACKUP" = true ]; then
                echo -e "  ${BLUE}2.${NC} Restore backup: ${CYAN}./scripts/db-backup.sh restore -f <file>${NC}"
            fi
            ;;
        full)
            echo -e "${MAGENTA}═══════════════════════════════════════════════════════════${NC}"
            echo -e "${MAGENTA}  ✅ Full reset complete!${NC}"
            echo -e "${MAGENTA}═══════════════════════════════════════════════════════════${NC}"
            echo ""
            log_warn "Everything has been reset to clean state!"
            echo ""
            log_info "Next steps:"
            echo -e "  ${BLUE}1.${NC} Rebuild images: ${CYAN}docker-compose build${NC}"
            echo -e "  ${BLUE}2.${NC} Run setup:      ${CYAN}./setup.sh${NC}"
            if [ "$KEEP_BACKUP" = true ]; then
                echo -e "  ${BLUE}3.${NC} Restore backup: ${CYAN}./scripts/db-backup.sh restore -f <file>${NC}"
            fi
            ;;
    esac
    echo ""
}

# ═══════════════════════════════════════════════════════════════════════════════
# Main
# ═══════════════════════════════════════════════════════════════════════════════

main() {
    parse_arguments "$@"
    confirm_reset
    create_backup
    stop_services
    remove_volumes
    remove_images
    clean_build_cache
    system_cleanup
    restart_services
    show_final_summary
}

main "$@"
