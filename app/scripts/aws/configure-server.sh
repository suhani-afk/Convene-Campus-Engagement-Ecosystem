#!/usr/bin/env bash
set -euo pipefail
IP_ADDRESS=${1:?Pass the instance public IPv4 address}
BUILD=/home/ec2-user/convene-build
DB_SOURCE=/home/ec2-user/convene.db
test -f "$DB_SOURCE"
test -f "$BUILD/test-results/production-size.json"
sudo id convene >/dev/null 2>&1 || sudo useradd --system --home-dir /var/lib/convene --shell /sbin/nologin convene
sudo install -d -o convene -g convene -m 750 /var/lib/convene /var/lib/convene/uploads
if ! sudo test -e /var/lib/convene/convene.db; then
  sudo install -o convene -g convene -m 640 "$DB_SOURCE" /var/lib/convene/convene.db
fi
sudo install -d -o root -g root -m 755 /opt/convene/releases /var/www/letsencrypt
RUNTIME=$(node -e "const r=require('$BUILD/test-results/production-size.json');console.log(r.runtimeDirectory)")
RELEASE=/opt/convene/releases/$(date -u +%Y%m%dT%H%M%SZ)
sudo cp -a "$RUNTIME" "$RELEASE"
sudo install -d -o convene -g convene -m 750 /var/cache/convene
if sudo test -d "$RELEASE/.next/cache"; then sudo rm -rf "$RELEASE/.next/cache"; fi
sudo ln -s /var/cache/convene "$RELEASE/.next/cache"
sudo chown -R root:root "$RELEASE"
sudo chmod -R a+rX "$RELEASE"
sudo ln -sfn "$RELEASE" /opt/convene/next
if ! sudo test -e /etc/convene.env; then
  SECRET=$(openssl rand -hex 32)
  sudo tee /etc/convene.env >/dev/null <<EOF
NODE_ENV=production
AUTH_URL=https://$IP_ADDRESS
AUTH_SECRET=$SECRET
DATABASE_URL=file:/var/lib/convene/convene.db
HOSTNAME=127.0.0.1
PORT=3000
UPLOAD_MAX_BYTES=122880
UPLOAD_USER_BYTES=10485760
UPLOAD_TOTAL_BYTES=104857600
UPLOAD_DISK_HEADROOM_BYTES=268435456
EOF
  sudo chmod 600 /etc/convene.env
fi
sudo tee /etc/systemd/system/convene.service >/dev/null <<'EOF'
[Unit]
Description=CONVENE Next.js application
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=convene
Group=convene
WorkingDirectory=/opt/convene/current
EnvironmentFile=/etc/convene.env
ExecStart=/usr/bin/node /opt/convene/current/scripts/start-standalone.mjs
Restart=on-failure
RestartSec=5
TimeoutStopSec=30
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=strict
ProtectHome=true
ReadWritePaths=/var/lib/convene /var/cache/convene
MemoryMax=650M
StandardOutput=journal
StandardError=journal

[Install]
WantedBy=multi-user.target
EOF
sudo tee /etc/nginx/conf.d/convene.conf >/dev/null <<'EOF'
server {
    listen 80 default_server;
    server_name _;
    location /.well-known/acme-challenge/ { root /var/www/letsencrypt; }
    location / { return 301 https://$host$request_uri; }
}
EOF
sudo rm -f /etc/nginx/conf.d/default.conf
sudo nginx -t
sudo systemctl daemon-reload
sudo systemctl enable --now nginx
sudo ln -sfn "$(readlink -f /opt/convene/next)" /opt/convene/current
sudo systemctl enable --now convene
echo "RELEASE=$RELEASE"
echo 'CONVENE service and HTTP certificate challenge site configured.'
