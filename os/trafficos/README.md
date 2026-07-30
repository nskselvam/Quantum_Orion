# TrafficOS (C++ Kernel + Driver Layer)

TrafficOS is a microkernel-style C++ runtime that integrates with the Django backend in a closed traffic optimisation loop.

## Architecture

- Kernel layer: boots runtime and coordinates services
- Driver layer: HTTP + Django endpoint drivers
- Service layer: closed-loop controller
- Backend integration: Django endpoints for routes, simulation, traffic, vehicles, roads, statistics

## Closed Loop

1. Health check (`/api/health/`)
2. Route assignment (`/routes/`)
3. Simulation start (`/simulation/start/`)
4. Telemetry polling (`/traffic/`, `/vehicles/`, `/roads/`, `/statistics/`)
5. Repeat for N cycles

## Build

```bash
cd os/trafficos
cmake -S . -B build
cmake --build build
```

## Run

Start Django first:

```bash
cd backend
source ../.venv/bin/activate
python manage.py runserver 0.0.0.0:8000
```

Run TrafficOS closed loop:

```bash
cd os/trafficos
./build/trafficos http://127.0.0.1:8000 5 1000 hybrid
```

Arguments:

1. Base URL (default: `http://127.0.0.1:8000`)
2. Number of loop cycles (default: `5`)
3. Sleep between cycles in milliseconds (default: `1000`)
4. Mode: `classical`, `hybrid`, or `quantum` (default: `hybrid`)

## Notes

- Uses system `curl` through a thin HTTP driver to avoid extra library dependencies.
- Designed to demonstrate OS-style layering and multi-stack integration for hackathon presentation.
