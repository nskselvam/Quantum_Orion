# ml_engine

C++ traffic prediction and scoring engine linked against the native route engine.

Build target:

- `quantum_orion_ml_predictor` - native predictor CLI that consumes route metrics and produces traffic predictions as JSON

Files:

- `predictor.hpp` - ML prediction types and declarations
- `predictor.cpp` - ML prediction implementation using `cpp_engine`
- `predictor_cli.cpp` - JSON CLI entry point consumed by Django
- `model.bin` - placeholder for a trained model artifact

This folder is intended for the C++ implementation of traffic prediction, ETA refinement, and route scoring, using the C++ engine as the feature source.
