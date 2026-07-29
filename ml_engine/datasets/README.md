# Datasets

This folder stores native ML training data for the Quantum Orion predictor.

Current contents:

- `route_training_samples.csv` - sample route metrics and targets for training and calibration

The training loader in `training/DatasetLoader.hpp` reads this data to support linear, neural, and hybrid model calibration.