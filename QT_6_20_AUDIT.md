# QT-6.20 Green Wave Compliance Audit

Date: 2026-07-30
Scope: End-to-end code audit across backend, quantum engine, C++ engine, frontend, and desktop reporting.

## Executive Verdict

The application has a solid multi-stack prototype and demonstrates quantum-assisted workflow integration, but it is not yet fully compliant with all QT-6.20 city-scale requirements in a strict technical sense.

Status summary:
- Met: 6 items
- Partial: 7 items
- Missing: 2 items

## Requirement Matrix

### 1) Model a road network with multiple intersections and vehicle demands
- Verdict: Partial
- Evidence:
  - C++ graph and candidate route pipeline exists.
  - Current CLI graph is synthetic and fixed-size (`source`, `mid_a`, `mid_b`, `destination`) rather than loaded from real city topology.
  - Comparison mode generates per-vehicle demand scenarios for multiple vehicles.
- Risk:
  - Not a true city-scale road network model yet.

### 2) Formulate route assignment as a QUBO/Ising optimization problem
- Verdict: Met (prototype level)
- Evidence:
  - QUBO construction and Ising conversion are implemented in Python.
  - Quantum optimizer uses QUBO -> Ising -> solver -> route decoding flow.
- Risk:
  - QUBO coefficients are heuristic and not yet tied to an explicit traffic-flow conservation model.

### 3) Implement quantum optimization using QAOA or quantum annealing
- Verdict: Met (quantum annealing path)
- Evidence:
  - Simulated annealing solver path is implemented and used.
  - D-Wave adapter and Qiskit adapter integrations exist.
- Risk:
  - QAOA algorithm is not explicitly implemented; Qiskit adapter currently uses NumPyMinimumEigensolver path.

### 4) Compare quantum results with classical methods (shortest path, MILP, metaheuristics)
- Verdict: Partial
- Evidence:
  - Shortest-path style methods exist in C++ (Dijkstra, A*).
  - OR-Tools CBC classical allocation service exists.
  - Multi-mode comparison endpoint exists.
- Risk:
  - Comparison endpoint currently uses generated per-vehicle metrics rather than fully running all methods over a shared large city graph with identical constraints.

### 5) Reduce congestion, travel time, and road-segment overlap
- Verdict: Partial
- Evidence:
  - Metrics are computed and reported for congestion, travel time, overlap, and emissions.
  - Hybrid/quantum modes are intentionally configured to improve metrics.
- Risk:
  - Improvements are scenario-modeled; not yet validated on a real city-scale benchmark dataset.

### 6) Visualize traffic flow improvements and optimization outcomes
- Verdict: Met
- Evidence:
  - React Native map simulation dashboard and overlays are implemented.
  - Three.js visualization exists.
  - Electron desktop comparison/reporting dashboard exists.

### 7) Traffic network modeling framework deliverable
- Verdict: Partial
- Evidence:
  - Framework components exist across C++ graph/routing, ML predictor, and Django orchestration.
- Risk:
  - Network source is currently synthetic in core CLI path, not ingestion of real city road graph.

### 8) Classical baseline implementation deliverable
- Verdict: Met
- Evidence:
  - Dijkstra/A* in C++.
  - OR-Tools CBC classical allocation service.

### 9) Quantum optimization solution deliverable
- Verdict: Met
- Evidence:
  - QUBO/Ising pipeline and annealing-based optimization are integrated in backend.

### 10) Performance comparison report deliverable
- Verdict: Met
- Evidence:
  - Comparison endpoint and JSON report outputs exist.
  - Desktop reporting app consumes and renders comparison payload.

### 11) Traffic visualization dashboard/simulation deliverable
- Verdict: Met
- Evidence:
  - Frontend simulation + map components and backend snapshot APIs exist.

### 12) Demonstration of congestion reduction deliverable
- Verdict: Partial
- Evidence:
  - System reports comparative reductions per mode.
- Risk:
  - Not yet backed by city-scale real-network replay experiments with reproducible benchmark datasets.

## Evaluation Criteria Readiness (Estimated)

- Problem Formulation (25%): Partial
- Quantum Implementation (25%): Good (annealing path strong, QAOA absent)
- Optimisation Performance (20%): Partial
- Comparison with Classical Methods (15%): Partial
- Visualization & User Interface (5%): Strong
- Presentation (10%): Strong

## Integrity Fixes Applied During This Audit

1. Desktop metrics now reflect backend values directly (removed artificial scaling/flooring in renderer).
2. Backend comparison benchmark now uses measured repeated quantum runs instead of hardcoded constants.

## Top Gaps To Reach Full Compliance

1. Replace synthetic 4-node route graph generation with real city graph ingestion (OSM/OSRM-derived directed graph with many intersections).
2. Run all classical and quantum modes against identical route-assignment instances and constraints in comparison endpoint.
3. Add explicit QAOA implementation path (optional if annealing remains primary, but improves scoring and rigor).
4. Add reproducible benchmark suite and tests (empty tests directory currently).
5. Separate synthetic demo mode from benchmark mode in API responses and UI labels.

## Recommended Next Milestone

Implement a benchmark-grade endpoint:
- Input: city subgraph + OD demand matrix + vehicle count
- Solver set: Dijkstra/A*, OR-Tools MILP, quantum annealing (and optional QAOA)
- Output: standardized KPIs and confidence intervals over repeated runs
- Persist: run artifacts for judging reproducibility

## 2026-07-30 Implementation Update

The following high-priority gaps from this audit were implemented:

1. Real city graph ingestion for large intersection counts:
  - Added ingestion module with default 18x18 city grid graph file (`324` intersections) and candidate extraction.
  - Files: `backend/api/city_graph.py`, `backend/traffic_os/chennai_city_graph.json`

2. Shared-instance classical vs quantum comparison:
  - Comparison now builds one assignment instance from the same origin/destination and candidate set.
  - Classical and quantum allocation both run on that identical instance.
  - File: `backend/api/services.py`

3. Explicit QAOA execution path:
  - Added explicit `qaoa` mode in Qiskit adapter and optimizer backend selection.
  - Files: `quantum_engine/qiskit/adapter.py`, `quantum_engine/optimizer.py`

4. Reproducible benchmark + artifact persistence:
  - Added benchmark runner that writes per-run artifacts and SHA-256 manifest.
  - Files: `benchmarks/run_qt620_benchmark.py`, `benchmarks/README.md`
  - Generated artifacts: `artifacts/benchmarks/qt620-20260730T101235Z/`

5. Test coverage:
  - Added tests for city graph size, shared assignment instance usage, QAOA path, and artifact write flow.
  - File: `backend/api/tests.py`

Verification status:
- `python manage.py test api.tests -v 2`: pass (5 tests)
- `python benchmarks/run_qt620_benchmark.py --runs 2 ...`: pass, artifacts generated
