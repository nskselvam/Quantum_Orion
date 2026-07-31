#!/bin/bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

echo "[watch_esp32_boot] waiting for ESP32-S3 connection..."
while true; do
  if ls /dev/cu.usbmodem* >/dev/null 2>&1; then
    echo "[watch_esp32_boot] device detected, booting kernel demo"
    bash "$SCRIPT_DIR/setup.sh" --iso
    exit 0
  fi
  sleep 1
done