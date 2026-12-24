#!/usr/bin/env bash
set -euo pipefail
DEST=${1:?Pass a new output archive path under /home/ec2-user}
case "$DEST" in /home/ec2-user/convene-backup-*.tar.gz) ;; *) echo 'Unexpected backup destination' >&2; exit 2;; esac
test ! -e "$DEST"
DB=$(sed -n 's/^DATABASE_URL=file://p' /etc/convene.env)
case "$DB" in /var/lib/convene/convene.db|/var/lib/convene/walkthrough/convene.db) ;; *) echo 'Unexpected active database path' >&2; exit 2;; esac
UPLOADS=$(dirname "$DB")/uploads
test -d "$UPLOADS"
TMP=$(mktemp -d /home/ec2-user/convene-backup-work-XXXXXXXX)
trap 'rm -rf "$TMP"' EXIT
python3 - "$DB" "$TMP/convene.db" <<'PY'
import sqlite3, sys
src=sqlite3.connect(f'file:{sys.argv[1]}?mode=ro', uri=True)
dst=sqlite3.connect(sys.argv[2])
src.backup(dst)
assert dst.execute('PRAGMA quick_check').fetchone()[0]=='ok'
dst.close(); src.close()
PY
cp -a "$UPLOADS" "$TMP/uploads"
tar -czf "$DEST" -C "$TMP" convene.db uploads
chown ec2-user:ec2-user "$DEST"
chmod 600 "$DEST"
sha256sum "$DEST"