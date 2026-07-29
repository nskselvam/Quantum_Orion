#!/bin/bash
# Quick pipeline runner - shows CPP, ML, Quantum outputs in terminal
cd "$(dirname "$0")" || exit 1
python3 run_pipeline.py "${1:-13.0815}" "${2:-80.2745}" "${3:-13.0908}" "${4:-80.2862}" "${5:-hybrid}"
