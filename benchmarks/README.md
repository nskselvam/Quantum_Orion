# QT-6.20 Benchmark Suite

This suite runs reproducible city-scale comparison experiments and stores immutable JSON artifacts for judging.

## Run

```bash
python benchmarks/run_qt620_benchmark.py --runs 5 --vehicles 20 --max-routes 5 --seed 20260730 --quantum-mode qaoa
```

## Outputs

Artifacts are written under:

- `artifacts/benchmarks/qt620-<timestamp>/run_001.json`
- `artifacts/benchmarks/qt620-<timestamp>/manifest.json`
- `artifacts/benchmarks/latest.json`

Each run artifact includes:

- shared assignment instance metadata
- per-mode vehicle routes and metrics
- rankings and recommendation
- performance benchmark statistics

The manifest includes per-run SHA-256 hashes for integrity checks.
