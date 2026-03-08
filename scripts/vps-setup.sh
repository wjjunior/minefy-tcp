#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────
# vps-setup.sh — Initial setup for a fresh Debian VPS
#
# Run as root:  bash scripts/vps-setup.sh
# ─────────────────────────────────────────────────────────────
set -euo pipefail

# ─── Colors ─────────────────────────────────────────────────
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

info()  { echo -e "${GREEN}[INFO]${NC}  $*"; }
warn()  { echo -e "${YELLOW}[WARN]${NC}  $*"; }

# ─── Check root ─────────────────────────────────────────────
if [[ $EUID -ne 0 ]]; then
    echo "This script must be run as root."
    exit 1
fi

# ─── 1. System update ──────────────────────────────────────
info "Updating system packages..."
apt-get update && apt-get upgrade -y

# ─── 2. Install essentials ─────────────────────────────────
info "Installing essential packages..."
apt-get install -y \
    ca-certificates \
    curl \
    gnupg \
    git \
    ufw \
    fail2ban

# ─── 3. Install Docker ─────────────────────────────────────
info "Installing Docker..."
if command -v docker &>/dev/null; then
    warn "Docker already installed, skipping."
else
    install -m 0755 -d /etc/apt/keyrings
    curl -fsSL https://download.docker.com/linux/debian/gpg -o /etc/apt/keyrings/docker.asc
    chmod a+r /etc/apt/keyrings/docker.asc

    echo \
      "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] \
      https://download.docker.com/linux/debian \
      $(. /etc/os-release && echo "$VERSION_CODENAME") stable" \
      > /etc/apt/sources.list.d/docker.list

    apt-get update
    apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
    systemctl enable docker
    info "Docker installed successfully."
fi

# ─── 4. Create deploy user ─────────────────────────────────
DEPLOY_USER="deploy"
if id "$DEPLOY_USER" &>/dev/null; then
    warn "User '$DEPLOY_USER' already exists, skipping."
else
    info "Creating user '$DEPLOY_USER'..."
    adduser --disabled-password --gecos "" "$DEPLOY_USER"
    usermod -aG docker "$DEPLOY_USER"

    # Copy SSH authorized_keys from root
    mkdir -p /home/$DEPLOY_USER/.ssh
    cp /root/.ssh/authorized_keys /home/$DEPLOY_USER/.ssh/authorized_keys
    chown -R $DEPLOY_USER:$DEPLOY_USER /home/$DEPLOY_USER/.ssh
    chmod 700 /home/$DEPLOY_USER/.ssh
    chmod 600 /home/$DEPLOY_USER/.ssh/authorized_keys
    info "User '$DEPLOY_USER' created. SSH keys copied from root."
fi

# ─── 5. Configure firewall ─────────────────────────────────
info "Configuring firewall (ufw)..."
ufw default deny incoming
ufw default allow outgoing
ufw allow 22/tcp comment "SSH"
ufw allow 9281/tcp comment "GalileoSky TCP"
ufw allow 63277/tcp comment "OpenClaw"
ufw allow 80/tcp comment "HTTP"
ufw allow 443/tcp comment "HTTPS"
ufw --force enable
info "Firewall enabled: SSH (22) + TCP server (9281) + OpenClaw (63277) + HTTP (80) + HTTPS (443)."

# ─── 6. Configure fail2ban ─────────────────────────────────
info "Enabling fail2ban..."
systemctl enable fail2ban
systemctl start fail2ban

# ─── 7. Generate deploy key for GitHub ─────────────────────
DEPLOY_KEY="/home/$DEPLOY_USER/.ssh/github_deploy_key"
if [[ -f "$DEPLOY_KEY" ]]; then
    warn "Deploy key already exists, skipping."
else
    info "Generating SSH deploy key for GitHub..."
    sudo -u "$DEPLOY_USER" ssh-keygen -t ed25519 -f "$DEPLOY_KEY" -N "" -C "minefy-tcp-deploy"
    echo ""
    info "Add this public key to your GitHub repo as a Deploy Key:"
    info "  Repo → Settings → Deploy keys → Add deploy key"
    echo ""
    cat "${DEPLOY_KEY}.pub"
    echo ""
fi

# ─── 8. Configure SSH for GitHub ───────────────────────────
SSH_CONFIG="/home/$DEPLOY_USER/.ssh/config"
if ! grep -q "github.com" "$SSH_CONFIG" 2>/dev/null; then
    cat >> "$SSH_CONFIG" <<EOF
Host github.com
    IdentityFile $DEPLOY_KEY
    IdentitiesOnly yes
EOF
    chown $DEPLOY_USER:$DEPLOY_USER "$SSH_CONFIG"
    chmod 600 "$SSH_CONFIG"
    info "SSH config for GitHub written."
fi

# ─── Done ───────────────────────────────────────────────────
echo ""
info "═══════════════════════════════════════════════════"
info " VPS setup complete!"
info "═══════════════════════════════════════════════════"
echo ""
info "Next steps:"
info "  1. Add the deploy key above to your GitHub repo"
info "  2. SSH in as deploy user:  ssh deploy@<VPS_IP>"
info "  3. Clone the repo:"
info "     git clone git@github.com:<user>/minefy-tcp.git /root/projects/minefy-tcp"
info "  4. Configure environment:"
info "     cd /root/projects/minefy-tcp && cp .env.example .env && nano .env"
info "  5. Deploy:"
info "     bash scripts/deploy.sh"
