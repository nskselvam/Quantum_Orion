# Quantum Orion Navigation

Quantum Orion is a next-generation smart city traffic optimization platform built for quantum-assisted route planning.

This frontend is the control surface for the full system. It visualizes the live city traffic network, lets the user search or pin locations, compares route options, and renders traffic and vehicle movement in real time while the backend and engine layers perform optimization.

## Frontend Features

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

Candidate routes are generated using OSRM and rendered in the UI.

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

### Classical Optimization View

The frontend can visualize routes generated using classical optimization algorithms.

Supported algorithms include:

- Dijkstra
- A*
- Google OR-Tools

### Quantum Optimization View

The same traffic problem is converted into a Quadratic Unconstrained Binary Optimization (QUBO) model on the backend/engine side and visualized in the app.

Pipeline shown in the product:

Traffic Network → Graph Construction → Cost Function → QUBO Generation → Ising Conversion → Hamiltonian Construction → Quantum Annealing → Optimal Route

### Hybrid Optimization

The UI compares:

- Classical optimization
- Quantum optimization

The application displays:

- Travel time
- Total distance
- Congestion score
- Carbon emissions
- Road utilization
- Capacity violations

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

The frontend is prepared to communicate with Django REST APIs.

Expected backend endpoints include:

- Route generation
- Traffic prediction
- Optimization
- Vehicle updates
- Live simulation

## Technology Stack

- React Native
- Expo SDK 54
- TypeScript
- react-native-maps
- OpenStreetMap
- Nominatim
- OSRM

## Project Structure

```text
frontend/
├── App.tsx
├── assets/
├── src/
│   ├── animations/
│   ├── components/
│   ├── screens/
│   ├── services/
│   ├── navigation/
│   ├── hooks/
│   ├── store/
│   ├── utils/
│   └── types/
└── assets/
```

## Current Status

- ✅ Interactive map
- ✅ Location search
- ✅ Reverse geocoding
- ✅ Route generation
- ✅ Multi-route rendering
- ✅ Vehicle animation
- 🚧 Django backend integration
- 🚧 C++ optimization engine integration
- 🚧 Machine learning engine integration
- 🚧 QUBO generation integration
- 🚧 Quantum optimization engine integration
- 🚧 Hybrid comparison dashboard expansion

## Notes

- `react-native-maps` works in Expo Go, but native production builds may need additional Google Maps configuration depending on your platform and deployment target.
- Public routing and geocoding APIs can rate-limit requests. If you plan to scale this app, you should host your own routing/search stack or add caching.
- The frontend is built to consume route alternatives and simulation data from the backend, C++ engine, and quantum engine.

## Common Issues

### No route appears

- Make sure both source and destination are selected.
- Try pinning a location directly on the map.
- Try using latitude/longitude if a place search does not return the location you want.

### Search results look incomplete

- Nominatim can miss some locations or limit results.
- Paste coordinates directly into the search box for exact control.

## License

See [LICENSE](LICENSE).
