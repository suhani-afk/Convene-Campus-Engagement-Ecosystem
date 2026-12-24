#!/usr/bin/env bash
set -euo pipefail
ARCHIVE=${1:?Pass a Linux runtime archive under /home/ec2-user}
case "$ARCHIVE" in /home/ec2-user/convene-runtime-*.tar.gz) ;; *) echo 'Unexpected release archive path' >&2; exit 2;; esac
test -f "$ARCHIVE"
OLD=$(readlink -f /opt/convene/current)
test -f "$OLD/server.js"
NEW=/opt/convene/releases/$(date -u +%Y%m%dT%H%M%SZ)
sudo install -d -o root -g root -m 755 "$NEW"
sudo tar -xzf "$ARCHIVE" -C "$NEW"
sudo test -f "$NEW/server.js"
if sudo test -d "$NEW/.next/cache"; then sudo rm -rf "$NEW/.next/cache"; fi
sudo ln -s /var/cache/convene "$NEW/.next/cache"
sudo chown -R root:root "$NEW"
sudo chmod -R a+rX "$NEW"
sudo ln -sfn "$OLD" /opt/convene/previous
sudo ln -s "$NEW" /opt/convene/current.pending
sudo mv -Tf /opt/convene/current.pending /opt/convene/current
sudo systemctl restart convene
READY=0
for attempt in $(seq 1 30); do
  if curl -fsS --max-time 2 http://127.0.0.1:3000/ >/dev/null 2>&1; then READY=1; break; fi
  sleep 1
done
if [ "$READY" -ne 1 ]; then
  sudo ln -s "$OLD" /opt/convene/current.pending
  sudo mv -Tf /opt/convene/current.pending /opt/convene/current
  sudo systemctl restart convene
  echo 'New release failed health check; previous app release restored. Database was not overwritten.' >&2
  exit 1
fi
echo "Release active: $NEW; previous app release: $OLD"
