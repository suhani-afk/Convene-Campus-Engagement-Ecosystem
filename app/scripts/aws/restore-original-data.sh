#!/usr/bin/env bash
set -euo pipefail
[[ $(id -u) -eq 0 ]] || { echo 'Run as root.' >&2; exit 1; }
ORIGINAL=/etc/convene.env.before-walkthrough-20261027
WALKTHROUGH=/etc/convene.env.walkthrough-20261027
[[ -f "$ORIGINAL" && -f /var/lib/convene/convene.db && -f /var/lib/convene/walkthrough/convene.db ]]
[[ ! -e "$WALKTHROUGH" ]] || { echo 'Saved walkthrough environment already exists; refusing overwrite.' >&2; exit 1; }
grep -qx 'DATABASE_URL=file:/var/lib/convene/walkthrough/convene.db' /etc/convene.env
python3 - /var/lib/convene/convene.db <<'PY'
import sqlite3, sys
db=sqlite3.connect(f'file:{sys.argv[1]}?mode=ro', uri=True)
assert db.execute('PRAGMA quick_check').fetchone()[0]=='ok'
db.close()
PY
install -o root -g root -m 600 /etc/convene.env "$WALKTHROUGH"
SWITCHED=0
rollback() {
  if [[ "$SWITCHED" -eq 1 ]]; then
    install -o root -g root -m 600 "$WALKTHROUGH" /etc/convene.env
    systemctl restart convene || true
    echo 'Original activation failed; walkthrough environment restored.' >&2
  fi
}
trap rollback ERR
install -o root -g root -m 600 "$ORIGINAL" /etc/convene.env
SWITCHED=1
systemctl restart convene
READY=0
for attempt in $(seq 1 30); do
  if curl -fsS --max-time 2 http://127.0.0.1:3000/api/health >/dev/null 2>&1; then READY=1; break; fi
  sleep 1
done
[[ "$READY" -eq 1 ]] || { echo 'Original app did not become healthy.' >&2; false; }
trap - ERR
echo 'Original data active. Walkthrough database, uploads and environment remain preserved.'