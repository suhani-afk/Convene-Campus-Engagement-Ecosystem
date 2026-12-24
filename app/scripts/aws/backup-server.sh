#!/usr/bin/env bash
set -euo pipefail
DEST=${1:?Pass a new output archive path under /home/ec2-user}
case "$DEST" in /home/ec2-user/convene-backup-*.tar.gz) ;; *) echo 'Unexpected backup destination' >&2; exit 2;; esac
test ! -e "$DEST"
TMP=$(mktemp -d /home/ec2-user/convene-backup-work-XXXXXXXX)
trap 'rm -rf "$TMP"' EXIT
python3 - "$TMP/convene.db" <<'PY'
import sqlite3, sys
src=sqlite3.connect('file:/var/lib/convene/convene.db?mode=ro', uri=True)
dst=sqlite3.connect(sys.argv[1])
src.backup(dst)
assert dst.execute('PRAGMA quick_check').fetchone()[0]=='ok'
dst.close(); src.close()
PY
cp -a /var/lib/convene/uploads "$TMP/uploads"
tar -czf "$DEST" -C "$TMP" convene.db uploads
chown ec2-user:ec2-user "$DEST"
chmod 600 "$DEST"
sha256sum "$DEST"
