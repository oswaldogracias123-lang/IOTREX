#!/bin/bash
# Deploys SP621E Bluetooth LED Controller + updated Pi Bridge to ossie@ossie.local
set -e

PI_HOST="${1:-ossie.local}"
PI_USER="ossie"
PI_PASS="ossie123"
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"

echo "=== 1. Uploading sp621e_ble.py and esp32_pi_bridge.py to ${PI_USER}@${PI_HOST} ==="
expect -c "
spawn scp -o StrictHostKeyChecking=no ${SCRIPT_DIR}/sp621e_ble.py ${SCRIPT_DIR}/esp32_pi_bridge.py ${PI_USER}@${PI_HOST}:/home/ossie/IOTREX_FINAL/
expect \"password:\"
send \"${PI_PASS}\r\"
expect eof
"

echo "=== 2. Installing bleak, enabling Bluetooth, and restarting iotrex-final-bridge ==="
expect -c "
set timeout 120
spawn ssh -o StrictHostKeyChecking=no ${PI_USER}@${PI_HOST} \"chmod +x /home/ossie/IOTREX_FINAL/sp621e_ble.py /home/ossie/IOTREX_FINAL/esp32_pi_bridge.py && /home/ossie/IOTREX_FINAL/venv/bin/pip install bleak && echo ${PI_PASS} | sudo -S rfkill unblock bluetooth && echo ${PI_PASS} | sudo -S systemctl restart iotrex-final-bridge.service && sleep 2 && systemctl is-active iotrex-final-bridge.service envirox-camera.service && /home/ossie/IOTREX_FINAL/venv/bin/python /home/ossie/IOTREX_FINAL/sp621e_ble.py --scan\"
expect \"password:\"
send \"${PI_PASS}\r\"
expect eof
"
