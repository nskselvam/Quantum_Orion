# Green Wave Command Center

Production-style city traffic operations dashboard for Chennai, designed for control-room workflows.

## Stack

- Next.js (App Router)
- TailwindCSS
- shadcn/ui configuration (`components.json`)
- Recharts for analytics
- React Leaflet for live map, zoom, pan, and clustering
- Framer Motion for motion and live feedback

## Setup

1. Install dependencies:

```bash
cd greenwave_command_center
npm install
```

2. Configure backend URL:

```bash
cp .env.example .env.local
```

Default is:

```bash
NEXT_PUBLIC_BACKEND_URL=http://127.0.0.1:8000
```

3. Start Django backend:

```bash
cd backend
source ../.venv/bin/activate
python manage.py runserver 0.0.0.0:8000
```

4. Run dashboard:

```bash
cd greenwave_command_center
npm run dev
```

Open `http://localhost:3000`.

## Connected Endpoints

- `GET /api/health/`
- `POST /api/comparison/`
- `GET /statistics/`

The dashboard polls every 30 seconds and keeps visual telemetry active using realistic fallback signal data.
