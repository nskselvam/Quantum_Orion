import type {
  BackendRoad,
  BackendStats,
  BackendTrafficSnapshot,
  BackendVehicle,
  ComparisonPayload,
  SystemHealth
} from './types';

const BASE_URL = process.env.NEXT_PUBLIC_BACKEND_URL ?? 'http://127.0.0.1:8000';

async function safeJson<T>(response: Response): Promise<T | null> {
  if (!response.ok) {
    return null;
  }
  try {
    return (await response.json()) as T;
  } catch {
    return null;
  }
}

export async function fetchHealth(): Promise<SystemHealth | null> {
  const response = await fetch(`${BASE_URL}/api/health/`, { cache: 'no-store' });
  return safeJson<SystemHealth>(response);
}

export async function fetchComparison(): Promise<ComparisonPayload | null> {
  const response = await fetch(`${BASE_URL}/api/comparison/`, {
    method: 'POST',
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      origin: { latitude: 13.0815, longitude: 80.2745 },
      destination: { latitude: 13.0908, longitude: 80.2862 },
      num_vehicles: 20,
      max_routes: 5,
      seed: Math.floor(Date.now() / 30000),
      quantum_mode: 'qaoa'
    })
  });
  return safeJson<ComparisonPayload>(response);
}

export async function fetchStats(): Promise<BackendStats | null> {
  const response = await fetch(`${BASE_URL}/statistics/`, { cache: 'no-store' });
  return safeJson<BackendStats>(response);
}

export async function fetchTraffic() {
  const response = await fetch(`${BASE_URL}/traffic/`, { cache: 'no-store' });
  return safeJson<BackendTrafficSnapshot>(response);
}

export async function fetchRoads() {
  const response = await fetch(`${BASE_URL}/roads/`, { cache: 'no-store' });
  return safeJson<BackendRoad[]>(response);
}

export async function fetchVehicles() {
  const response = await fetch(`${BASE_URL}/vehicles/`, { cache: 'no-store' });
  return safeJson<BackendVehicle[]>(response);
}

export async function startSimulation(payload: {
  origin: { latitude: number; longitude: number };
  destination: { latitude: number; longitude: number };
  mode: 'classical' | 'hybrid' | 'quantum';
  profile?: 'driving';
}) {
  const response = await fetch(`${BASE_URL}/simulation/start/`, {
    method: 'POST',
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  return safeJson<Record<string, unknown>>(response);
}
