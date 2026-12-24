#!/usr/bin/env bash
set -euo pipefail
NEW_IP=${1:?Pass new public IPv4 address}
[[ "$NEW_IP" =~ ^[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+$ ]]
OLD_IP=$(sudo sed -n 's#^AUTH_URL=https://##p' /etc/convene.env)
[[ "$OLD_IP" =~ ^[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+$ ]]
if [ "$NEW_IP" = "$OLD_IP" ]; then
  echo 'Public IP unchanged; no certificate rebind needed.'
  exit 0
fi
sudo /opt/convene/certbot-venv311/bin/certbot certonly --non-interactive --agree-tos --register-unsafely-without-email --preferred-profile shortlived --webroot --webroot-path /var/www/letsencrypt --ip-address "$NEW_IP"
sudo test -f "/etc/letsencrypt/live/$NEW_IP/fullchain.pem"
sudo python3 - "$OLD_IP" "$NEW_IP" <<'PY'
from pathlib import Path
import sys
old,new=sys.argv[1:]
for name in ['/etc/convene.env','/etc/nginx/conf.d/convene.conf']:
    path=Path(name)
    data=path.read_text()
    if old not in data: raise SystemExit(f'Expected old IP missing from {name}')
    path.write_text(data.replace(old,new))
PY
sudo chmod 600 /etc/convene.env
sudo nginx -t
sudo systemctl reload nginx
sudo systemctl restart convene
systemctl is-active convene nginx
echo "CONVENE now uses https://$NEW_IP/"
