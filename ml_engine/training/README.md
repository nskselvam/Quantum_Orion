# Training

This folder contains native ML training helpers for the Quantum Orion predictor.

Provided files:

- `TrainingSample.hpp` - route feature and target sample definition
- `TrainingMetrics.hpp` - metrics returned by the trainer
- `DatasetLoader.hpp` - CSV loader for the sample dataset
- `Trainer.hpp` - algorithm-specific calibration helper

The current pipeline supports `linear`, `neural`, and `hybrid` native algorithms.