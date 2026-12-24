#!/usr/bin/env bash
set -euo pipefail
sudo install -d -m 755 /etc/systemd/journald.conf.d
sudo tee /etc/systemd/journald.conf.d/convene.conf >/dev/null <<'EOF'
[Journal]
SystemMaxUse=50M
RuntimeMaxUse=20M
MaxRetentionSec=7day
EOF
sudo systemctl restart systemd-journald
sudo journalctl --disk-usage
