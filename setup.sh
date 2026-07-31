#!/bin/bash

echo "================================="
echo "ESP32 Setup Script Started"
echo "Date: $(date)"
echo "================================="

# Wait a moment
sleep 2

# Find ESP32 serial port
PORT=$(ls /dev/cu.usb* /dev/cu.wchusbserial* /dev/cu.SLAB_USBtoUART* 2>/dev/null | head -n 1)

if [ -z "$PORT" ]; then
    echo "❌ ESP32 not found."
    exit 1
fi

echo "✅ ESP32 detected on:"
echo "$PORT"

# Example commands
echo "Running setup..."
sleep 1

# Print chip information (requires esptool)
esptool.py --port "$PORT" chip_id

# Or flash firmware
# esptool.py --chip esp32s3 --port "$PORT" write_flash 0x0 firmware.bin

# Or copy files with mpremote
# mpremote connect "$PORT" fs cp main.py :

echo "Setup Complete!"
