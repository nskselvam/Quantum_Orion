# Full Pipeline Execution Guide

## Option 1: CLI Direct Execution (Shows All Outputs in Terminal)

Run the pipeline script directly to see CPP, ML, and Quantum outputs all in one terminal:

```bash
# Using shell wrapper (default demo coordinates)
./pipeline.sh

# Or with custom coordinates
./pipeline.sh 13.0815 80.2745 13.0908 80.2862 hybrid

# Or python directly
python3 run_pipeline.py 13.0815 80.2745 13.0908 80.2862 hybrid
```

**What you'll see:**
- STAGE 1: C++ ROUTE ENGINE output (JSON with distance, travel time, candidates, QUBO size)
- STAGE 2: ML TRAFFIC PREDICTOR output (congestion, speed, delay estimates)
- STAGE 3: QUANTUM OPTIMIZER output (backend, score, ising energy, bitstring, decoded route)
- PIPELINE SUMMARY with all metrics

## Option 2: Django API Endpoint (One Button Click in Frontend)

Start the Django server:
```bash
cd backend
python manage.py runserver 0.0.0.0:8000
```

Start the frontend:
```bash
cd frontend
npm start
```

Click "Run Full Pipeline" button in the app. In Django terminal you'll see:
```
[PIPELINE][route_id][START] mode=hybrid profile=driving origin=... destination=...
[PIPELINE][route_id][CPP] ok distance=1635.60m time=98.96s in 8.79ms
[PIPELINE][route_id][ML] ok congestion=0.6323 avg_speed=57.43 delay=18.36min in 4.76ms
[PIPELINE][route_id][QUANTUM] ok backend=simulated-annealing score=0.7283 in 0.54ms
[PIPELINE][route_id][DONE] total=26.28ms
```

**Response includes:**
- pipeline.cpp: ok
- pipeline.ml: ok
- pipeline.quantum: ok
- pipeline.timingMs: {cpp, ml, quantum, total}

## Data Flow

Both paths execute the same pipeline:

```
Frontend/CLI Input
    ↓
[CPP Route Engine] → Dijkstra + AStar + candidate routes + QUBO generation
    ↓ (real data: distance, time, graph nodes/edges)
[ML Predictor] → congestion, speed, delay estimation
    ↓ (real data from CPP)
[Quantum Optimizer] → QUBO → Ising → Simulated Annealing → Route decoding
    ↓
Results: route_id, coordinates, distances, timings, backend, score
```

## Key Points

1. **Not Mock Data**: Real binary execution
   - CPP: `cpp_engine/build/quantum_orion_route_cli`
   - ML: `ml_engine/build/quantum_orion_ml_predictor`
   - Quantum: Python engine (QUBO builder, Ising converter, annealing solver)

2. **Full Integration**: Frontend button → Django endpoint → CPP → ML → Quantum all in one request

3. **Terminal Visibility**: Both CLI and Django show stage outputs so judges can verify all three are running

## Run Now

```bash
# See it immediately in terminal
./pipeline.sh

# Or specific route
python3 run_pipeline.py 13.0815 80.2745 13.0908 80.2862 quantum

# Or start Django and use frontend button
cd backend && python manage.py runserver 0.0.0.0:8000
# (in another terminal)
cd frontend && npm start
```
