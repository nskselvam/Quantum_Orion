# Quantum Orion Backend

Django REST backend for Quantum Orion.

## What it provides

- API health and system snapshot endpoints
- Routing search and candidate route endpoints
- Traffic simulation endpoint
- Optimization job endpoints
- PostgreSQL-ready local configuration
- Seed command for demo data

## Local Setup

### 1. Create a virtual environment

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
```

### 2. Install dependencies

```bash
pip install -r requirements.txt
```

### 3. Configure environment

Copy the example file:

```bash
cp .env.example .env
```

Edit `.env` for your local PostgreSQL instance.

### 4. Create the PostgreSQL database

Example:

```bash
createdb quantum_orion
```

### 5. Run migrations

```bash
python manage.py makemigrations
python manage.py migrate
```

### 6. Seed demo data

```bash
python manage.py seed_demo_data
```

### 7. Start the server

```bash
python manage.py runserver
```

## API Endpoints

- `GET /health/`
- `GET /api/`
- `GET /api/health/`
- `GET /api/system/`
- `GET /routing/search/`
- `GET /routing/candidates/`
- `POST /routing/simulate/`
- `POST /optimizer/solve/`
- `GET /optimizer/latest/`

## Backend Structure

- `config/` - Django project settings and URL routing
- `api/` - system-level API endpoints and snapshots
- `routing/` - route requests, route candidates, road and vehicle snapshots
- `optimizer/` - optimization job tracking and solve endpoints
- `users/` - user profile support
- `cpp/` - Python bridge for the C++ engine
- `ml/` - Python bridge for the ML engine
- `quantum/` - Python bridge for the quantum engine

## Notes

- The backend prefers PostgreSQL when `DJANGO_DATABASE_URL` is set.
- If `DJANGO_DATABASE_URL` is missing, the backend falls back to SQLite for convenience.
- The seed command creates demo data for the frontend dashboard and optimization views.

## Demo vs Production

- Demo mode is the default local experience: SQLite is allowed, dependency paths can be missing, and the health endpoint reports degraded status instead of failing hard.
- Production mode requires `DJANGO_SECRET_KEY` and a PostgreSQL `DJANGO_DATABASE_URL`.
- The health endpoints report runtime state and dependency availability so deployment issues are visible immediately.
