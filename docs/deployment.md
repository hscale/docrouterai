# DocRoute AI -- Deployment Guide

## Server: Hetzner ARM64 (135.181.46.209)

Same server as production BPMS. Separate database, ports, and nginx sites.

## Pre-requisites

- Cloudflare DNS records (Flexible SSL):
  - `docroute.isobpms.com` -> 135.181.46.209
  - `docroute-api.isobpms.com` -> 135.181.46.209
- DashScope API key (Coding Plan)
- SSH access via `../operations/ssh-scripts/ssh-209.sh`

## 1. Build Locally

```bash
# Backend (ARM64 cross-compile)
cd backend
GOOS=linux GOARCH=arm64 CGO_ENABLED=0 go build -ldflags="-s -w" -o docroute-api-linux-arm64 ./cmd/api

# Frontend
cd app
VITE_API_URL=https://docroute-api.isobpms.com npx vite build
```

## 2. Server Setup

```bash
# SSH in
PASS=$(grep PASS= ../operations/ssh-scripts/ssh-209.sh | cut -d'"' -f2)
HOST="root@135.181.46.209"

# Create directories
ssh $HOST "mkdir -p /opt/apps/docroute/{api,frontend} /var/bpms/storage/docroute"

# Create database
ssh $HOST "su - postgres -c \"psql -c \\\"CREATE DATABASE docroute;\\\"\""
```

## 3. Deploy Backend

```bash
# Stop if running
ssh $HOST "systemctl stop docroute-api 2>/dev/null; killall docroute-api 2>/dev/null; rm -f /opt/apps/docroute/api/docroute-api"

# Upload binary
scp docroute-api-linux-arm64 $HOST:/opt/apps/docroute/api/docroute-api
ssh $HOST "chmod +x /opt/apps/docroute/api/docroute-api"

# Create .env
ssh $HOST "cat > /opt/apps/docroute/api/.env << 'ENVEOF'
DATABASE_URL=postgres://bpms:Bpms2026Prod!@localhost:5432/docroute?sslmode=disable
JWT_SECRET=docroute-jwt-secret-2026
PORT=9091
DASHSCOPE_API_KEY=sk-sp-525fa0de089b4004af342ab8d888a503
DASHSCOPE_ENDPOINT=https://coding-intl.dashscope.aliyuncs.com/apps/anthropic
MEMORIX_URL=http://127.0.0.1:8420
MEMORIX_PROJECT=docroute-ai
LOCAL_STORAGE_PATH=/var/bpms/storage
ENVEOF"

# Create systemd service
ssh $HOST "cat > /etc/systemd/system/docroute-api.service << 'EOF'
[Unit]
Description=DocRoute AI API
After=network.target postgresql.service

[Service]
Type=simple
WorkingDirectory=/opt/apps/docroute/api
EnvironmentFile=/opt/apps/docroute/api/.env
ExecStart=/opt/apps/docroute/api/docroute-api
Restart=always
RestartSec=5
LimitNOFILE=65535

[Install]
WantedBy=multi-user.target
EOF"

ssh $HOST "systemctl daemon-reload && systemctl enable docroute-api && systemctl start docroute-api"
```

## 4. Deploy Frontend

```bash
tar czf /tmp/docroute-fe.tar.gz -C app/dist .
scp /tmp/docroute-fe.tar.gz $HOST:/tmp/
ssh $HOST "cd /opt/apps/docroute/frontend && rm -rf * && tar xzf /tmp/docroute-fe.tar.gz"
```

## 5. Deploy Memorix

```bash
# Option A: Build on server
ssh $HOST "apt-get install -y cargo && cd /opt/apps && git clone https://github.com/netadx1ai/memorix.git && cd memorix && cargo build --release"
ssh $HOST "cp /opt/apps/memorix/target/release/memorix-server /opt/apps/docroute/memorix-server"

# Create Memorix systemd service
ssh $HOST "cat > /etc/systemd/system/memorix.service << 'EOF'
[Unit]
Description=Memorix Semantic Memory Server
After=network.target

[Service]
Type=simple
Environment=MEMORIX_PORT=8420
Environment=MEMORIX_DATA_DIR=/var/bpms/storage/memorix
Environment=MEMORIX_LOG_LEVEL=info
ExecStart=/opt/apps/docroute/memorix-server
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
EOF"

ssh $HOST "mkdir -p /var/bpms/storage/memorix && systemctl daemon-reload && systemctl enable memorix && systemctl start memorix"
```

## 6. Nginx Configuration

```bash
# API proxy
ssh $HOST "cat > /etc/nginx/sites-available/docroute-api.isobpms.com << 'EOF'
server {
    listen 80;
    server_name docroute-api.isobpms.com;
    client_max_body_size 50M;

    location / {
        proxy_pass http://127.0.0.1:9091;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_read_timeout 300s;
    }
}
EOF"

# Frontend static
ssh $HOST "cat > /etc/nginx/sites-available/docroute.isobpms.com << 'EOF'
server {
    listen 80;
    server_name docroute.isobpms.com;

    root /opt/apps/docroute/frontend;
    index index.html;

    location / {
        try_files \$uri \$uri/ /index.html;
    }
}
EOF"

ssh $HOST "ln -sf /etc/nginx/sites-available/docroute-api.isobpms.com /etc/nginx/sites-enabled/"
ssh $HOST "ln -sf /etc/nginx/sites-available/docroute.isobpms.com /etc/nginx/sites-enabled/"
ssh $HOST "nginx -t && systemctl reload nginx"
```

## 7. Seed Demo Data

```bash
pip3 install requests
API_URL=https://docroute-api.isobpms.com python3 demo/seed_demo.py
```

## Verify

```bash
curl https://docroute-api.isobpms.com/healthz
# Should return: {"status":"ok","service":"bpms"}

curl https://docroute-api.isobpms.com/api
# Should return: {"service":"bpms","version":"0.2.0"}
```

Open https://docroute.isobpms.com in browser.

## Troubleshooting

```bash
# Check service status
ssh $HOST "systemctl status docroute-api"
ssh $HOST "systemctl status memorix"

# View logs
ssh $HOST "journalctl -u docroute-api -f"
ssh $HOST "journalctl -u memorix -f"

# Check port bindings
ssh $HOST "ss -tlnp | grep -E '9091|8420'"
```
