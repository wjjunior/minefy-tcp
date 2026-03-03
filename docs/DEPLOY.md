# ═══════════════════════════════════════════════════════════════════════════════
# Minefy TCP - Deployment Guide
# MNY-67: Complete Deployment Documentation
# ═══════════════════════════════════════════════════════════════════════════════

## 📋 Table of Contents

1. [Prerequisites](#prerequisites)
2. [Quick Start](#quick-start)
3. [Environment Variables](#environment-variables)
4. [Production Deployment](#production-deployment)
5. [SSL/TLS Configuration](#ssltls-configuration)
6. [Monitoring & Logging](#monitoring--logging)
7. [Backup & Restore](#backup--restore)
8. [Troubleshooting](#troubleshooting)
9. [Security Checklist](#security-checklist)

---

## Prerequisites

### System Requirements

| Component | Minimum | Recommended |
|-----------|---------|-------------|
| CPU | 2 cores | 4+ cores |
| RAM | 4 GB | 8+ GB |
| Disk | 20 GB SSD | 50+ GB SSD |
| OS | Ubuntu 20.04+ | Ubuntu 22.04 LTS |

### Required Software

- Docker Engine 24.0+
- Docker Compose 2.20+
- Git

### Install Docker (Ubuntu)

```bash
# Update system
sudo apt update && sudo apt upgrade -y

# Install Docker
sudo apt install -y docker.io docker-compose-plugin

# Add user to docker group
sudo usermod -aG docker $USER
newgrp docker

# Verify installation
docker --version
docker compose version
```

---

## Quick Start

### 1. Clone Repository

```bash
git clone https://github.com/wjjunior/minefy-tcp.git
cd minefy-tcp
```

### 2. Configure Environment

```bash
# Copy example environment file
cp .env.example .env

# Edit configuration
nano .env
```

### 3. Start Services

```bash
# Run setup script (creates database, runs migrations)
./scripts/db-setup.sh

# Start all services
docker-compose up -d
```

### 4. Verify Deployment

```bash
# Check service status
docker-compose ps

# View logs
docker-compose logs -f

# Test API health
curl http://localhost:3000/health
```

---

## Environment Variables

### Database Configuration

| Variable | Default | Description |
|----------|---------|-------------|
| `DB_NAME` | `minefy_tcp` | PostgreSQL database name |
| `DB_USER` | `minefy` | Database username |
| `DB_PASSWORD` | - | **Required** - Database password |
| `DB_HOST` | `minefy-tcp-db` | Internal Docker hostname |
| `DB_PORT` | `5432` | Internal database port |
| `DB_EXTERNAL_PORT` | `5433` | External access port (localhost only) |

### TCP Ingestor

| Variable | Default | Description |
|----------|---------|-------------|
| `TCP_PORT` | `9281` | TCP server port for device connections |
| `LOG_LEVEL` | `INFO` | Logging level (DEBUG, INFO, WARNING, ERROR) |
| `BATCH_SIZE` | `50` | Database batch insert size |
| `BATCH_FLUSH_INTERVAL` | `5` | Batch flush interval in seconds |

### Platform API

| Variable | Default | Description |
|----------|---------|-------------|
| `PLATFORM_PORT` | `3000` | HTTP API port |
| `JWT_SECRET` | - | **Required** - JWT signing secret |
| `JWT_REFRESH_SECRET` | - | **Required** - JWT refresh secret |
| `JWT_EXPIRATION` | `15m` | Access token expiration |
| `JWT_REFRESH_EXPIRATION` | `7d` | Refresh token expiration |
| `CORS_ORIGINS` | - | Comma-separated allowed origins |
| `THROTTLE_TTL` | `60` | Rate limit window (seconds) |
| `THROTTLE_LIMIT` | `100` | Requests per window |
| `TYPEORM_SYNCHRONIZE` | `false` | Auto-sync schema (dev only!) |

### Redis

| Variable | Default | Description |
|----------|---------|-------------|
| `REDIS_URL` | `redis://redis:6379/0` | Redis connection URL |
| `REDIS_HOST` | `redis` | Redis hostname |
| `REDIS_PORT` | `6379` | Redis port |

### Web Dashboard

| Variable | Default | Description |
|----------|---------|-------------|
| `WEB_PORT` | `3001` | Web dashboard port |
| `NEXT_PUBLIC_API_URL` | - | **Required** - Public API URL |

### Email Configuration (Optional)

| Variable | Description |
|----------|-------------|
| `EMAIL_PROVIDER` | Provider: `resend`, `sendgrid`, `ses`, `smtp` |
| `RESEND_API_KEY` | Resend API key |
| `SENDGRID_API_KEY` | SendGrid API key |
| `SMTP_HOST` | SMTP server hostname |
| `SMTP_PORT` | SMTP port (usually 587) |
| `SMTP_USER` | SMTP username |
| `SMTP_PASSWORD` | SMTP password |
| `EMAIL_FROM` | Sender email address |
| `EMAIL_FROM_NAME` | Sender name |

---

## Production Deployment

### 1. Server Preparation

```bash
# Update system
sudo apt update && sudo apt upgrade -y

# Install fail2ban for security
sudo apt install -y fail2ban

# Configure firewall
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow ssh
sudo ufw allow http
sudo ufw allow https
sudo ufw allow 9281/tcp  # TCP ingestor port
sudo ufw enable
```

### 2. Generate Secrets

```bash
# Generate secure secrets
export JWT_SECRET=$(openssl rand -base64 32)
export JWT_REFRESH_SECRET=$(openssl rand -base64 32)
export DB_PASSWORD=$(openssl rand -base64 24)

echo "JWT_SECRET=$JWT_SECRET"
echo "JWT_REFRESH_SECRET=$JWT_REFRESH_SECRET"
echo "DB_PASSWORD=$DB_PASSWORD"
```

### 3. Configure Environment

Create `.env.production`:

```bash
# Database
DB_PASSWORD=your-secure-password-here
DB_NAME=minefy_tcp
DB_USER=minefy

# JWT (generate with: openssl rand -base64 32)
JWT_SECRET=your-jwt-secret-here
JWT_REFRESH_SECRET=your-jwt-refresh-secret-here

# API
NEXT_PUBLIC_API_URL=https://api.yourdomain.com
CORS_ORIGINS=https://app.yourdomain.com

# Production settings
NODE_ENV=production
TYPEORM_SYNCHRONIZE=false
LOG_LEVEL=INFO

# Timezone
TZ=America/Sao_Paulo
```

### 4. Deploy with Docker Compose

```bash
# Production profile with Nginx
sudo docker-compose --profile production up -d
```

### 5. Configure Nginx SSL

See [SSL/TLS Configuration](#ssltls-configuration) section.

---

## SSL/TLS Configuration

### Using Let's Encrypt

```bash
# Install certbot
sudo apt install -y certbot

# Generate certificate
sudo certbot certonly --standalone -d api.yourdomain.com -d app.yourdomain.com

# Copy certificates
sudo cp /etc/letsencrypt/live/yourdomain.com/fullchain.pem ./nginx/ssl/cert.pem
sudo cp /etc/letsencrypt/live/yourdomain.com/privkey.pem ./nginx/ssl/key.pem
sudo chown -R $USER:$USER ./nginx/ssl

# Auto-renewal
echo "0 3 * * * certbot renew --quiet && cp /etc/letsencrypt/live/yourdomain.com/*.pem /path/to/nginx/ssl/" | sudo crontab -
```

### Nginx Configuration

Create `nginx/nginx.conf`:

```nginx
events {
    worker_connections 1024;
}

http {
    upstream platform {
        server platform:3000;
    }

    upstream web {
        server web:3000;
    }

    # API Server
    server {
        listen 443 ssl http2;
        server_name api.yourdomain.com;

        ssl_certificate /etc/nginx/ssl/cert.pem;
        ssl_certificate_key /etc/nginx/ssl/key.pem;

        location / {
            proxy_pass http://platform;
            proxy_http_version 1.1;
            proxy_set_header Upgrade $http_upgrade;
            proxy_set_header Connection 'upgrade';
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
            proxy_cache_bypass $http_upgrade;
        }
    }

    # Web Dashboard
    server {
        listen 443 ssl http2;
        server_name app.yourdomain.com;

        ssl_certificate /etc/nginx/ssl/cert.pem;
        ssl_certificate_key /etc/nginx/ssl/key.pem;

        location / {
            proxy_pass http://web;
            proxy_http_version 1.1;
            proxy_set_header Upgrade $http_upgrade;
            proxy_set_header Connection 'upgrade';
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
            proxy_cache_bypass $http_upgrade;
        }
    }

    # HTTP to HTTPS redirect
    server {
        listen 80;
        server_name _;
        return 301 https://$host$request_uri;
    }
}
```

---

## Monitoring & Logging

### View Logs

```bash
# All services
docker-compose logs -f

# Specific service
docker-compose logs -f platform

# Last 100 lines
docker-compose logs --tail=100 platform
```

### Resource Monitoring

```bash
# Container stats
docker stats

# System resources
htop
```

### Log Rotation

Docker automatically rotates logs. Configuration in `docker-compose.yml`:

```yaml
logging:
  driver: "json-file"
  options:
    max-size: "100m"
    max-file: "5"
```

---

## Backup & Restore

### Create Backup

```bash
# Automated backup
./scripts/db-backup.sh backup

# Custom filename
./scripts/db-backup.sh backup -f pre-migration.sql.gz

# Uncompressed
./scripts/db-backup.sh backup --no-compress
```

### Restore Backup

```bash
# List backups
./scripts/db-backup.sh list

# Restore
./scripts/db-backup.sh restore -f backup-20250101_120000.sql.gz

# Force restore (skip confirmation)
./scripts/db-backup.sh restore -f backup.sql.gz --force
```

### Automated Backups

Add to crontab:

```bash
# Daily backup at 2 AM
0 2 * * * cd /path/to/minefy-tcp && ./scripts/db-backup.sh backup

# Weekly cleanup (keep 30 days)
0 3 * * 0 cd /path/to/minefy-tcp && ./scripts/db-backup.sh clean
```

---

## Troubleshooting

### Container Won't Start

```bash
# Check logs
docker-compose logs <service-name>

# Check container status
docker-compose ps

# Restart service
docker-compose restart <service-name>

# Rebuild and restart
docker-compose up -d --build <service-name>
```

### Database Connection Issues

```bash
# Check database health
docker-compose exec minefy-tcp-db pg_isready -U minefy

# Connect to database
docker-compose exec minefy-tcp-db psql -U minefy -d minefy_tcp

# Check logs
docker-compose logs minefy-tcp-db
```

### Migration Failures

```bash
# Reset database (WARNING: Data loss!)
./scripts/db-setup.sh --reset

# Or manual migration:
docker-compose run --rm platform npx typeorm migration:run
```

### Port Conflicts

```bash
# Check port usage
sudo netstat -tlnp | grep :3000

# Change ports in .env
PLATFORM_PORT=3002
WEB_PORT=3003
```

### High Memory Usage

```bash
# Check memory usage
docker stats --no-stream

# Restart services
docker-compose restart

# Prune unused data
docker system prune -a
```

### Common Errors

| Error | Solution |
|-------|----------|
| `bind: address already in use` | Change port in `.env` |
| `connection refused` | Check if service is healthy: `docker-compose ps` |
| `permission denied` | Run `sudo chown -R $USER:$USER .` |
| `unhealthy container` | Check logs: `docker-compose logs <service>` |

---

## Security Checklist

### Before Production

- [ ] Change all default passwords
- [ ] Generate strong JWT secrets (`openssl rand -base64 32`)
- [ ] Disable `TYPEORM_SYNCHRONIZE` (set to `false`)
- [ ] Restrict `CORS_ORIGINS` to your domains only
- [ ] Enable firewall (UFW)
- [ ] Configure SSL/TLS certificates
- [ ] Set up automated backups
- [ ] Review exposed ports (only 80, 443, and TCP_PORT)
- [ ] Enable log rotation
- [ ] Set up monitoring/alerts

### Environment Variables

| Variable | Required | Secure Value |
|----------|----------|--------------|
| `DB_PASSWORD` | ✅ | 24+ random chars |
| `JWT_SECRET` | ✅ | 32+ base64 chars |
| `JWT_REFRESH_SECRET` | ✅ | 32+ base64 chars |
| `RESEND_API_KEY` | ⚪ | Use environment-specific keys |
| `SENDGRID_API_KEY` | ⚪ | Use environment-specific keys |

---

## Support

For issues and questions:
- GitHub Issues: https://github.com/wjjunior/minefy-tcp/issues
- Documentation: https://docs.minefy.com

---

## License

UNLICENSED - Private use only
