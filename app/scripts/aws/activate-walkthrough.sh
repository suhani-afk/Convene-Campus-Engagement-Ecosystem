#!/usr/bin/env bash
set -euo pipefail
[[ $(id -u) -eq 0 ]] || { echo 'Run as root.' >&2; exit 1; }
SOURCE=/home/ec2-user/convene-walkthrough-snapshot.db
DEST=/var/lib/convene/walkthrough/convene.db
OLD_ENV=/etc/convene.env.before-walkthrough-20261027
EXPECTED_SHA=c34377f50e9808844c295cce426e1434be23fbd7de961767e4558c938dfd1a84
[[ -f "$SOURCE" && -f /etc/convene.env && -f /var/lib/convene/convene.db ]]
[[ ! -e "$DEST" && ! -e "$OLD_ENV" ]] || { echo 'Walkthrough or rollback file already exists; refusing to overwrite.' >&2; exit 1; }
printf '%s  %s\n' "$EXPECTED_SHA" "$SOURCE" | sha256sum -c - >/dev/null
python3 - "$SOURCE" <<'PY'
import sqlite3, sys
db=sqlite3.connect(f'file:{sys.argv[1]}?mode=ro', uri=True)
assert db.execute('PRAGMA quick_check').fetchone()[0]=='ok'
assert db.execute("SELECT COUNT(*) FROM auth_users WHERE email IN ('student@walkthrough.invalid','organizer@walkthrough.invalid','administrator@walkthrough.invalid')").fetchone()[0]==3
db.close()
PY
install -d -o convene -g convene -m 750 /var/lib/convene/walkthrough /var/lib/convene/walkthrough/uploads
install -o convene -g convene -m 640 "$SOURCE" "$DEST"
install -o root -g root -m 600 /etc/convene.env "$OLD_ENV"
grep -qx 'DATABASE_URL=file:/var/lib/convene/convene.db' "$OLD_ENV" || { echo 'Unexpected current database path; refusing switch.' >&2; exit 1; }
SECRET=$(openssl rand -hex 32)
TMP=$(mktemp /etc/convene.env.walkthrough.XXXXXX)
chmod 600 "$TMP"
sed -e "s#^DATABASE_URL=.*#DATABASE_URL=file:$DEST#" -e "s#^AUTH_SECRET=.*#AUTH_SECRET=$SECRET#" "$OLD_ENV" > "$TMP"
[[ $(grep -c '^AUTH_SECRET=' "$TMP") -eq 1 && $(grep -c '^DATABASE_URL=' "$TMP") -eq 1 ]]
SWITCHED=0
rollback() {
  if [[ "$SWITCHED" -eq 1 ]]; then
    install -o root -g root -m 600 "$OLD_ENV" /etc/convene.env
    systemctl restart convene || true
    echo 'Walkthrough activation failed; original environment restored.' >&2
  fi
}
trap rollback ERR
install -o root -g root -m 600 "$TMP" /etc/convene.env
rm -f "$TMP"
SWITCHED=1
systemctl restart convene
READY=0
for attempt in $(seq 1 30); do
  if curl -fsS --max-time 2 http://127.0.0.1:3000/api/health >/dev/null 2>&1; then READY=1; break; fi
  sleep 1
done
[[ "$READY" -eq 1 ]] || { echo 'Walkthrough app did not become healthy.' >&2; false; }
python3 - "$DEST" <<'PY'
import sqlite3, sys
db=sqlite3.connect(f'file:{sys.argv[1]}?mode=ro', uri=True)
assert db.execute('PRAGMA quick_check').fetchone()[0]=='ok'
print('Walkthrough active: users=%d, events=%d, experiences=%d' % tuple(db.execute('SELECT (SELECT COUNT(*) FROM users),(SELECT COUNT(*) FROM events),(SELECT COUNT(*) FROM growth_experiences)').fetchone()))
db.close()
PY
trap - ERR
echo 'Original SQLite, uploads and environment remain preserved for rollback.'