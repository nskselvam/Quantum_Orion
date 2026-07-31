#!/usr/bin/env bash
set -euo pipefail

RUN_ONLY=0
BUILD_ONLY=0
USE_ISO=0
SKIP_DATA=0

for arg in "$@"; do
  case "$arg" in
    --run-only) RUN_ONLY=1 ;;
    --build-only) BUILD_ONLY=1 ;;
    --iso) USE_ISO=1 ;;
    --skip-data) SKIP_DATA=1 ;;
    --help|-h)
      echo "Usage: bash setup.sh [--run-only] [--build-only] [--iso] [--skip-data]"
      exit 0
      ;;
  esac
done

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

echo "[QuantumOrionOS] setup start"

if [[ "$RUN_ONLY" -eq 0 ]]; then
  if ! command -v brew >/dev/null 2>&1; then
    echo "[QuantumOrionOS] Homebrew is required on macOS."
    exit 1
  fi

  for binpkg in "i686-elf-gcc:i686-elf-gcc" "i686-elf-grub-mkrescue:i686-elf-grub" "xorriso:xorriso" "qemu-system-i386:qemu" "node:node"; do
    bin="${binpkg%%:*}"
    pkg="${binpkg##*:}"
    if ! command -v "$bin" >/dev/null 2>&1 && [[ "$bin" != "i686-elf-grub-mkrescue" ]]; then
      echo "[QuantumOrionOS] Installing $pkg..."
      brew install "$pkg"
    fi
  done

  if [[ "$SKIP_DATA" -eq 0 ]]; then
    make data
  fi

  if [[ "$USE_ISO" -eq 1 ]]; then
    make iso
  else
    make build
  fi
fi

if [[ "$BUILD_ONLY" -eq 1 ]]; then
  echo "[QuantumOrionOS] build complete"
  exit 0
fi

echo "[QuantumOrionOS] launching QEMU"
if [[ "$USE_ISO" -eq 1 ]]; then
  make run
else
  make run-kernel
fi
