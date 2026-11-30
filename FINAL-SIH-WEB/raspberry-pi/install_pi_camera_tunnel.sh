#!/usr/bin/env bash
# Installs cloudflared + iotrex-camera-tunnel.service directly on the Raspberry Pi
# so the live camera stream works automatically on ANY Wi-Fi / hotspot.
set -euo pipefail

APP_DIR="/home/ossie/IOTREX_FINAL"
ENV_FILE="${APP_DIR}/.env"

echo "=== 1. Installing cloudflared for Raspberry Pi ==="
if ! command -v cloudflared >/dev/null 2>&1; then
  ARCH="$(uname -m)"
  case "$ARCH" in
    aarch64|arm64) CF_PKG="cloudflared-linux-arm64" ;;
    armv7l|armhf)  CF_PKG="cloudflared-linux-arm" ;;
    x86_64)        CF_PKG="cloudflared-linux-amd64" ;;
    *)             CF_PKG="cloudflared-linux-arm64" ;;
  esac
  curl -fsSL "https://github.com/cloudflare/cloudflared/releases/latest/download/${CF_PKG}" -o /tmp/cloudflared
  sudo install -m 0755 /tmp/cloudflared /usr/local/bin/cloudflared
  rm -f /tmp/cloudflared
fi
cloudflared --version

echo "=== 2. Installing systemd service iotrex-camera-tunnel.service ==="
sudo tee /etc/systemd/system/iotrex-camera-tunnel.service >/dev/null <<EOF
[Unit]
Description=IOTREX Autonomous Pi Camera Cloudflare Tunnel (Cross-Wi-Fi)
After=network-online.target envirox-camera.service
Wants=network-online.target

[Service]
Type=simple
User=ossie
WorkingDirectory=${APP_DIR}
EnvironmentFile=-${ENV_FILE}
ExecStart=${APP_DIR}/venv/bin/python ${APP_DIR}/pi_camera_tunnel.py
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
EOF

sudo systemctl daemon-reload
sudo systemctl enable --now iotrex-camera-tunnel.service
sleep 4
sudo systemctl status iotrex-camera-tunnel.service --no-pager -l
