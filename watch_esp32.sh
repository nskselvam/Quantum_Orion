#!/bin/bash
set -euo pipefail

ROOT_DIR="/Users/sudharsans/Quantum_Orion"
KERNEL_DIR="$ROOT_DIR/os/quantum_orion_kernel"
LAUNCH_SCRIPT="$KERNEL_DIR/setup.sh"
FOUND=0

echo "[watch_esp32] watching for ESP32 USB device and auto-booting Quantum Orion OS"
echo "[watch_esp32] kernel dir: $KERNEL_DIR"

while true; do
    if ls /dev/cu.usbmodem* >/dev/null 2>&1; then
        if [ "$FOUND" -eq 0 ]; then
            PORT=$(ls /dev/cu.usbmodem* | head -n 1)
            echo "[watch_esp32] ESP32 connected on $PORT"
            echo "[watch_esp32] booting Quantum Orion OS in QEMU..."
            (cd "$KERNEL_DIR" && bash "$LAUNCH_SCRIPT" --iso)
            FOUND=1
        fi
    else
        FOUND=0
    fi

    sleep 1
done
