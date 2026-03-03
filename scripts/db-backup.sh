#!/bin/bash
# ═══════════════════════════════════════════════════════════════════════════════
# db-backup.sh - Database Backup and Restore Script
# MNY-66: Backup/Restore operations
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
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"
BACKUP_DIR="${PROJECT_DIR}/backups"

# Default values
ACTION=""
BACKUP_FILE=""
COMPRESS=true
RETENTION_DAYS=30
CONTAINER_NAME="minefy-tcp-db"

# Help
show_help() {
    cat << EOF
Minefy TCP - Database Backup & Restore Script

Usage: $0 <backup|restore|list|clean> [OPTIONS]

Commands:
    backup              Create a new backup
    restore             Restore from a backup file
    list                List available backups
    clean               Remove old backups (older than retention days)

Backup Options:
    -f, --file          Custom backup filename
    -n, --no-compress   Don't compress the backup (SQL format)
    -r, --retention     Retention days for automatic cleanup [default: 30]

Restore Options:
    -f, --file          Backup file to restore (required)
    --force             Skip confirmation prompt

Examples:
    $0 backup                              # Create compressed backup
    $0 backup -f my-backup.sql.gz          # Custom filename
    $0 restore -f backup-20250101.sql.gz   # Restore from backup
    $0 list                                # Show all backups
    $0 clean                               # Remove old backups

EOF
}

# Load environment
load_env() {
    if [ -f "$PROJECT_DIR/.env" ]; then
        set -a
        source "$PROJECT_DIR/.env"
        set +a
    fi
    
    DB_NAME="${DB_NAME:-minefy_tcp}"
    DB_USER="${DB_USER:-minefy}"
    DB_PASSWORD="${DB_PASSWORD:-minefy_secret}"
}

# Ensure backup directory exists
ensure_backup_dir() {
    mkdir -p "$BACKUP_DIR"
}

# Get container status
check_container() {
    if ! docker ps --format "{{.Names}}" | grep -q "^${CONTAINER_NAME}$"; then
        echo -e "${RED}❌ Database container '$CONTAINER_NAME' is not running${NC}"
        echo -e "${YELLOW}   Start it with: docker-compose up -d minefy-tcp-db${NC}"
        exit 1
    fi
}

# Generate backup filename
generate_filename() {
    local timestamp=$(date +"%Y%m%d_%H%M%S")
    local filename="backup-${timestamp}"
    
    if [ -n "$BACKUP_FILE" ]; then
        echo "$BACKUP_FILE"
    else
        echo "${filename}.sql"
    fi
}

# Compress backup
compress_backup() {
    local file="$1"
    echo -e "${BLUE}🗜️  Compressing backup...${NC}"
    gzip "$file"
    echo "${file}.gz"
}

# Decompress backup
decompress_backup() {
    local file="$1"
    
    if [[ "$file" == *.gz ]]; then
        echo -e "${BLUE}🗜️  Decompressing backup...${NC}"
        gunzip -k "$file" 2>/dev/null || gunzip -c "$file" > "${file%.gz}"
        echo "${file%.gz}"
    else
        echo "$file"
    fi
}

# Backup function
do_backup() {
    echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"
    echo -e "${BLUE}  Creating Database Backup${NC}"
    echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"
    echo ""
    
    load_env
    ensure_backup_dir
    check_container
    
    local filename=$(generate_filename)
    local filepath="${BACKUP_DIR}/${filename}"
    
    echo -e "${BLUE}💾 Database:${NC} $DB_NAME"
    echo -e "${BLUE}📁 Output:${NC} $filepath"
    echo ""
    
    # Create backup
    echo -e "${BLUE}🔄 Dumping database...${NC}"
    docker exec -t "$CONTAINER_NAME" pg_dump \
        -U "$DB_USER" \
        -d "$DB_NAME" \
        --verbose \
        --no-owner \
        --no-privileges \
        --clean \
        --if-exists \
        > "$filepath"
    
    local size=$(du -h "$filepath" | cut -f1)
    echo -e "${GREEN}✅ Backup created: $size${NC}"
    
    # Compress if requested
    if [ "$COMPRESS" = true ] && [[ "$filename" != *.gz ]]; then
        filepath=$(compress_backup "$filepath")
        size=$(du -h "$filepath" | cut -f1)
        echo -e "${GREEN}✅ Compressed: $size${NC}"
    fi
    
    # Cleanup old backups
    echo ""
    echo -e "${BLUE}🧹 Cleaning old backups (older than $RETENTION_DAYS days)...${NC}"
    find "$BACKUP_DIR" -name "backup-*.sql*" -mtime +$RETENTION_DAYS -delete 2>/dev/null || true
    
    echo ""
    echo -e "${GREEN}═══════════════════════════════════════════════════════════${NC}"
    echo -e "${GREEN}  ✅ Backup complete!${NC}"
    echo -e "${GREEN}  📄 File: ${CYAN}$filepath${NC}"
    echo -e "${GREEN}  📊 Size: ${CYAN}$size${NC}"
    echo -e "${GREEN}═══════════════════════════════════════════════════════════${NC}"
}

# Restore function
do_restore() {
    echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"
    echo -e "${BLUE}  Restoring Database${NC}"
    echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"
    echo ""
    
    load_env
    check_container
    
    if [ -z "$BACKUP_FILE" ]; then
        echo -e "${RED}❌ Error: Backup file required${NC}"
        echo -e "   Use: $0 restore -f <backup-file>${NC}"
        exit 1
    fi
    
    # Handle relative paths
    if [[ "$BACKUP_FILE" != /* ]]; then
        BACKUP_FILE="${BACKUP_DIR}/${BACKUP_FILE}"
    fi
    
    if [ ! -f "$BACKUP_FILE" ]; then
        echo -e "${RED}❌ Backup file not found: $BACKUP_FILE${NC}"
        exit 1
    fi
    
    local size=$(du -h "$BACKUP_FILE" | cut -f1)
    
    echo -e "${YELLOW}⚠️  WARNING: This will REPLACE all current data!${NC}"
    echo -e "${BLUE}📄 File:${NC} $BACKUP_FILE"
    echo -e "${BLUE}📊 Size:${NC} $size"
    echo -e "${BLUE}🗄️  Target Database:${NC} $DB_NAME"
    echo ""
    
    if [ "$FORCE" != true ]; then
        read -p "Are you sure? Type 'RESTORE' to confirm: " confirm
        if [ "$confirm" != "RESTORE" ]; then
            echo -e "${YELLOW}Aborted.${NC}"
            exit 0
        fi
    fi
    
    echo ""
    echo -e "${BLUE}🔄 Preparing restore...${NC}"
    
    # Decompress if needed
    local sqlfile=$(decompress_backup "$BACKUP_FILE")
    
    # Stop dependent services to avoid conflicts
    echo -e "${BLUE}🛑 Stopping dependent services...${NC}"
    cd "$PROJECT_DIR"
    docker-compose stop minefy-tcp platform web 2>/dev/null || true
    
    echo -e "${BLUE}🔄 Restoring database...${NC}"
    
    # Copy file to container and restore
    local container_file="/tmp/restore-$(date +%s).sql"
    docker cp "$sqlfile" "${CONTAINER_NAME}:${container_file}"
    
    docker exec -t "$CONTAINER_NAME" psql \
        -U "$DB_USER" \
        -d postgres \
        -c "DROP DATABASE IF EXISTS ${DB_NAME};" 2>/dev/null || true
    
    docker exec -t "$CONTAINER_NAME" psql \
        -U "$DB_USER" \
        -d postgres \
        -c "CREATE DATABASE ${DB_NAME};"
    
    docker exec -t "$CONTAINER_NAME" psql \
        -U "$DB_USER" \
        -d "$DB_NAME" \
        -f "$container_file"
    
    # Cleanup
    docker exec -t "$CONTAINER_NAME" rm -f "$container_file"
    
    # Remove decompressed file if it was different
    if [ "$sqlfile" != "$BACKUP_FILE" ]; then
        rm -f "$sqlfile"
    fi
    
    echo ""
    echo -e "${GREEN}═══════════════════════════════════════════════════════════${NC}"
    echo -e "${GREEN}  ✅ Restore complete!${NC}"
    echo -e "${GREEN}═══════════════════════════════════════════════════════════${NC}"
    echo ""
    echo -e "Restart services: ${YELLOW}docker-compose up -d${NC}"
}

# List backups
list_backups() {
    echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"
    echo -e "${BLUE}  Available Backups${NC}"
    echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"
    echo ""
    
    ensure_backup_dir
    
    if [ ! -d "$BACKUP_DIR" ] || [ -z "$(ls -A "$BACKUP_DIR" 2>/dev/null)" ]; then
        echo -e "${YELLOW}No backups found in: $BACKUP_DIR${NC}"
        return 0
    fi
    
    printf "%-30s %-12s %-20s\n" "FILENAME" "SIZE" "DATE"
    printf "%-30s %-12s %-20s\n" "------------------------------" "------------" "--------------------"
    
    for file in "$BACKUP_DIR"/backup-*.sql*; do
        if [ -f "$file" ]; then
            local filename=$(basename "$file")
            local size=$(du -h "$file" 2>/dev/null | cut -f1)
            local date=$(stat -c %y "$file" 2>/dev/null | cut -d' ' -f1,2 | cut -d'.' -f1)
            printf "%-30s %-12s %-20s\n" "$filename" "$size" "$date"
        fi
    done
    
    echo ""
    echo -e "${BLUE}Backup location:${NC} $BACKUP_DIR"
}

# Clean old backups
clean_backups() {
    echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"
    echo -e "${BLUE}  Cleaning Old Backups${NC}"
    echo -e "${BLUE}  Retention: $RETENTION_DAYS days${NC}"
    echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"
    echo ""
    
    ensure_backup_dir
    
    local count=$(find "$BACKUP_DIR" -name "backup-*.sql*" -mtime +$RETENTION_DAYS 2>/dev/null | wc -l)
    
    if [ "$count" -eq 0 ]; then
        echo -e "${GREEN}✅ No old backups to clean${NC}"
        return 0
    fi
    
    echo -e "${BLUE}🗑️  Found $count backup(s) to remove${NC}"
    find "$BACKUP_DIR" -name "backup-*.sql*" -mtime +$RETENTION_DAYS -ls
    
    echo ""
    read -p "Delete these files? (y/N): " confirm
    if [ "$confirm" = "y" ] || [ "$confirm" = "Y" ]; then
        find "$BACKUP_DIR" -name "backup-*.sql*" -mtime +$RETENTION_DAYS -delete
        echo -e "${GREEN}✅ Cleaned $count old backup(s)${NC}"
    else
        echo -e "${YELLOW}Aborted.${NC}"
    fi
}

# Main
main() {
    if [ $# -eq 0 ]; then
        show_help
        exit 1
    fi
    
    ACTION="$1"
    shift
    
    # Parse options
    while [[ $# -gt 0 ]]; do
        case $1 in
            -f|--file)
                BACKUP_FILE="$2"
                shift 2
                ;;
            -n|--no-compress)
                COMPRESS=false
                shift
                ;;
            -r|--retention)
                RETENTION_DAYS="$2"
                shift 2
                ;;
            --force)
                FORCE=true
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
    
    case $ACTION in
        backup)
            do_backup
            ;;
        restore)
            do_restore
            ;;
        list)
            list_backups
            ;;
        clean)
            clean_backups
            ;;
        *)
            echo -e "${RED}Unknown command: $ACTION${NC}"
            show_help
            exit 1
            ;;
    esac
}

main "$@"
