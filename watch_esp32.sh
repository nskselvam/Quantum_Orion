#!/bin/bash

SCRIPT="$HOME/setup.sh"
FOUND=0

while true; do
    if ls /dev/cu.usbmodem* >/dev/null 2>&1; then
        if [ $FOUND -eq 0 ]; then
            echo "ESP32 connected"
            "$SCRIPT"
            FOUND=1
        fi
    else
        FOUND=0
    fi

    sleep 1
done
