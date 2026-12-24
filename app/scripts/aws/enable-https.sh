#!/usr/bin/env bash
set -euo pipefail
IP_ADDRESS=${1:?Pass the instance public IPv4 address}
sudo test -f "/etc/letsencrypt/live/$IP_ADDRESS/fullchain.pem"
sudo tee /etc/nginx/conf.d/convene.conf >/dev/null <<EOF
server {
    listen 80 default_server;
    server_name $IP_ADDRESS;
    location /.well-known/acme-challenge/ { root /var/www/letsencrypt; }
    location / { return 301 https://\$host\$request_uri; }
}
server {
    listen 443 ssl default_server;
    server_name $IP_ADDRESS;
    ssl_certificate /etc/letsencrypt/live/$IP_ADDRESS/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/$IP_ADDRESS/privkey.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_session_cache shared:CONVENE_SSL:1m;
    client_max_body_size 6m;
    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto https;
        proxy_set_header X-Forwarded-Host \$host;
        proxy_read_timeout 60s;
    }
}
EOF
sudo tee /usr/local/sbin/convene-cert-renew >/dev/null <<'EOF'
#!/usr/bin/env bash
set -euo pipefail
exec /opt/convene/certbot-venv311/bin/certbot renew --quiet --deploy-hook 'systemctl reload nginx'
EOF
sudo chmod 750 /usr/local/sbin/convene-cert-renew
sudo tee /etc/systemd/system/convene-cert-renew.service >/dev/null <<'EOF'
[Unit]
Description=Renew the CONVENE IP TLS certificate
[Service]
Type=oneshot
ExecStart=/usr/local/sbin/convene-cert-renew
EOF
sudo tee /etc/systemd/system/convene-cert-renew.timer >/dev/null <<'EOF'
[Unit]
Description=Check CONVENE IP TLS certificate renewal twice daily
[Timer]
OnCalendar=*-*-* 00,12:00:00
RandomizedDelaySec=900
Persistent=true
[Install]
WantedBy=timers.target
EOF
sudo nginx -t
sudo systemctl reload nginx
sudo systemctl daemon-reload
sudo systemctl enable --now convene-cert-renew.timer
echo 'CONVENE HTTPS proxy and certificate-renewal timer enabled.'
