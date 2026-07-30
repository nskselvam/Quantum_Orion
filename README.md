# Quantum Orion Navigation

Quantum Orion is a next-generation smart city traffic optimization platform built for quantum-assisted route planning.

The mobile application visualizes a live city traffic network where hundreds of vehicles are routed simultaneously using both classical optimization and quantum optimization. The system compares traditional algorithms with quantum annealing to determine the most efficient traffic distribution while reducing congestion, travel time, and carbon emissions.

## Features

### Interactive City Map

- OpenStreetMap-based interface
- Real-time map interaction
- Zoom, rotate, and pan
- Road highlighting
- Dynamic traffic visualization

### Smart Search

Search locations using:

- Place names
- Latitude / Longitude
- Reverse geocoding

Powered by:

- OpenStreetMap
- Nominatim

### Intelligent Route Generation

Candidate routes are generated using OSRM.

Supports:

- Driving
- Cycling
- Walking

Each route includes:

- Distance
- Estimated travel time
- Coordinates
- Road geometry

### Live Traffic Simulation

The application simulates approximately 100 moving vehicles simultaneously.

Every simulated vehicle contains:

- Vehicle ID
- Current position
- Speed
- Destination
- Route progress
- Traffic status

Vehicles move continuously using smooth interpolation to create a realistic traffic simulation.

### Dynamic Road Network

Every road continuously updates:

- Current vehicle count
- Maximum capacity
- Congestion level
- Average speed
- Estimated travel time
- Carbon emission estimate

Road colours indicate traffic conditions:

- 🟢 Free flow
- 🟡 Moderate traffic
- 🟠 Heavy traffic
- 🔴 Congested

### Classical Optimization

The application can visualize routes generated using classical optimization algorithms.

Supported algorithms include:

- Dijkstra
- A*
- Google OR-Tools

These algorithms provide the baseline solution for comparison.

### Quantum Optimization

The same traffic problem is converted into a Quadratic Unconstrained Binary Optimization (QUBO) model and solved through the native quantum engine.

The optimization pipeline performs:

Traffic Network → Graph Construction → Cost Function → QUBO Generation → Ising Conversion → Hamiltonian Construction → Quantum Annealing → Optimal Route

The optimized route is then visualized directly on the map.

The current quantum stack uses:

- Qiskit `qiskit`, `qiskit-aer`, `qiskit-optimization`, `qiskit-algorithms`
- D-Wave Ocean SDK `dwave-ocean-sdk`
- Scientific helpers `numpy`, `scipy`, `networkx`, `matplotlib`, `plotly`, `pandas`, `ortools`, `nbformat`

### Hybrid Optimization

Quantum Orion compares:

- Classical optimization
- Quantum optimization

Hybrid mode now runs as a composite pipeline:

- Classical seed generation
- Quantum/annealing refinement
- Composite scoring and comparison

The application displays:

- Travel time
- Total distance
- Congestion score
- Carbon emissions
- Road utilization
- Capacity violations

The backend route pipeline is centralized in the API service layer so the views stay thin and the orchestration logic is easier to test.

This allows direct comparison between both approaches.

### Real-Time Dashboard

The dashboard displays:

- Active vehicles
- Average speed
- Average travel time
- Total congestion
- Road utilization
- Carbon emissions
- Optimization mode
- System status

### Vehicle Animation

Vehicles:

- Move smoothly
- Rotate based on heading
- Follow optimized routes
- Update continuously
- Can be followed by the camera

### Traffic Heatmap

Road colours update continuously according to congestion.

The heatmap changes dynamically as optimization results change.

### Backend Ready

The application is prepared to communicate with Django REST APIs.

Future backend endpoints include:

- Route generation
- Traffic prediction
- Optimization
- Vehicle updates
- Live simulation

## Technology Stack

### Frontend

- React Native
- Expo SDK 54
- TypeScript
- react-native-maps

### Map Services

- OpenStreetMap
- Nominatim
- OSRM

### Backend

- Django REST Framework

### TrafficOS Runtime

- C++ microkernel-style runtime
- Driver layer for Django integration
- Closed-loop control execution (`routes -> simulation/start -> telemetry`) 

### High Performance Engine

- C++

### Machine Learning

- C++

### Quantum Engine

- Python
- Qiskit
- D-Wave Ocean SDK

## Project Structure

```text
Quantum_Orion/
├── frontend/                     # React Native + Expo
│   ├── assets/
│   ├── src/
│   │   ├── animations/
│   │   ├── components/
│   │   ├── screens/
│   │   ├── services/
│   │   ├── navigation/
│   │   ├── hooks/
│   │   ├── store/
│   │   ├── utils/
│   │   └── types/
│   └── App.tsx

├── backend/                      # Django REST API
│   ├── api/
│   ├── routing/
│   ├── optimizer/
│   ├── users/
│   ├── config/
│   ├── manage.py
│   └── requirements.txt

├── cpp_engine/
│   ├── graph/
│   │   Graph.cpp
│   │   Graph.hpp
│   ├── routing/
│   │   CandidateRoutes.cpp
│   ├── traffic/
│   │   TrafficModel.cpp
│   ├── costs/
│   │   CostFunction.cpp
│   ├── qubo/
│   │   QUBOGenerator.cpp
│   ├── classical/
│   │   Dijkstra.cpp
│   │   AStar.cpp
│   ├── bindings/
│   │   pybind_module.cpp
│   └── CMakeLists.txt

├── ml_engine/
│   ├── datasets/
│   ├── models/
│   ├── training/
│   ├── inference/
│   ├── predictor.cpp
│   └── model.bin

├── os/
│   └── trafficos/
│       ├── src/
│       │   ├── kernel/        # Traffic kernel orchestration
│       │   ├── drivers/       # HTTP + Django drivers
│       │   └── services/      # Closed-loop control service
│       ├── CMakeLists.txt
│       └── README.md

├── quantum_engine/
│   ├── qubo/
│   ├── ising/
│   ├── annealing/
│   ├── qiskit/
│   ├── dwave/
│   ├── decoder/
│   ├── optimizer.py
│   └── README.md

├── docs/

└── tests/
```

## Planned Backend Architecture

React Native → Django API → C++ Route Engine → C++ ML Engine → Quantum Engine (Qiskit or D-Wave) → Best Route → React Native

## Future Features

- Live GPS integration
- Real vehicle telemetry
- Multi-city support
- Emergency vehicle prioritization
- Adaptive traffic lights
- Reinforcement learning traffic prediction
- Quantum hardware execution on D-Wave
- Smart city digital twin

## Current Status

- ✅ Interactive map
- ✅ Location search
- ✅ Reverse geocoding
- ✅ Route generation
- ✅ Multi-route rendering
- ✅ Vehicle animation
- 🚧 Django backend
- 🚧 C++ optimization engine
- 🚧 Machine learning engine
- ✅ QUBO generation
- ✅ Quantum optimization engine
- 🚧 Hybrid comparison dashboard

Quantum Orion demonstrates how classical optimization, machine learning, and quantum computing can be integrated into a single smart-city traffic management platform capable of solving complex routing problems in real time.


cd /Users/sudharsans/Quantum_Orion/backend && source ../.venv/bin/activate && python manage.py runserver 0.0.0.0:8000
