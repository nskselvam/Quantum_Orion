Quantum Orion Desktop Report

Overview
- Production-style Electron desktop application for traffic optimisation reporting.
- Connects to the backend comparison API and renders:
  - Mode comparison table (classical, hybrid, quantum)
  - Efficiency bars
  - Benchmark panel (runs, avg time, iterations, error, heights, success rate)

Prerequisites
- Node.js 18+
- Backend API running on a reachable host

Default API
- http://172.31.99.205:8000

Run in Development
1. cd /Users/sudharsans/Quantum_Orion/report_desktop
2. npm install
3. npm run dev

Build Desktop Installer
- macOS: npm run build:mac
- Windows: npm run build:win
- Linux: npm run build:linux

Input Fields
- API Base URL
- Number of Vehicles
- Origin (lat,lng)
- Destination (lat,lng)

Notes
- The app uses Electron preload with contextIsolation enabled.
- Node integration is disabled in the renderer for security.
- Data is fetched from POST /api/comparison/.
