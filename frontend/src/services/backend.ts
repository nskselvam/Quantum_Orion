import type { Coordinate, RouteMode, RouteProfile } from '../types/navigation';
import type {
  BackendRouteResponse,
  BackendSearchResult,
  BackendSimulationStartResponse,
  BackendStatisticsResponse,
} from '../types/backend';
import type { OptimizationMode, RoadStat, TrafficDashboardData, Vehicle } from '../types/simulation';
import { getNetworkHostCandidates, normalizeHttpBaseUrl } from './networkHost';

// Resolve backend URL in this order:
// 1) Explicit env override (EXPO_PUBLIC_API_BASE_URL)
// 2) Bundler/device detected host
// 3) Known LAN fallback hosts
const ENV_BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL?.trim();

function getBaseUrlCandidates(): string[] {
  const fromEnv = ENV_BASE_URL ? [normalizeHttpBaseUrl(ENV_BASE_URL)] : [];
  const fromHosts = getNetworkHostCandidates().map((host) => `http://${host}:8000`);
  return [...new Set([...fromEnv, ...fromHosts])];
}

const BASE_URL = getBaseUrlCandidates()[0];

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const candidates = getBaseUrlCandidates();
  let lastError: Error | null = null;

  for (const baseUrl of candidates) {
    try {
      if (__DEV__) {
        console.log(`[backend] ${init?.method ?? 'GET'} ${baseUrl}${path}`);
      }

      const response = await fetch(`${baseUrl}${path}`, {
        headers: {
          'Content-Type': 'application/json',
          ...(init?.headers ?? {}),
        },
        ...init,
      });

      if (!response.ok) {
        if (__DEV__) {
          console.warn(`[backend] ${response.status} from ${baseUrl}${path}`);
        }
        lastError = new Error(`Backend request failed (${response.status}) at ${baseUrl}`);
        continue;
      }

      return (await response.json()) as T;
    } catch (error) {
      if (__DEV__) {
        console.warn(`[backend] Network error at ${baseUrl}${path}`, error);
      }
      lastError = error instanceof Error ? error : new Error(String(error));
    }
  }

  throw new Error(lastError?.message ?? `Backend request failed across hosts: ${candidates.join(', ')}`);
}

export type SearchPayload = {
  query: string;
};

export type RoutesPayload = {
  origin: Coordinate;
  destination: Coordinate;
  mode: RouteMode;
  profile?: RouteProfile;
};

export type SimulationStartPayload = {
  origin: Coordinate;
  destination: Coordinate;
  mode: RouteMode;
  routeId?: string;
};

function toOptimizationMode(raw: unknown): OptimizationMode {
  const mode = String(raw ?? '').toLowerCase();
  if (mode === 'classical' || mode === 'quantum' || mode === 'hybrid') {
    return mode;
  }
  return 'hybrid';
}

function toCoordinate(raw: any): Coordinate {
  return {
    latitude: Number(raw?.latitude ?? 0),
    longitude: Number(raw?.longitude ?? 0),
  };
}

function mapBackendVehicle(raw: any, fallbackMode: OptimizationMode, fallbackRouteId: string): Vehicle {
  const coordinate = toCoordinate(raw);
  const routePolyline = Array.isArray(raw?.routePolyline)
    ? raw.routePolyline.map(toCoordinate)
    : [coordinate];

  return {
    id: String(raw?.id ?? raw?.vehicle_id ?? `vehicle-${Math.random().toString(36).slice(2, 8)}`),
    vehicleType: raw?.vehicleType ?? 'car',
    priority: raw?.priority ?? 'standard',
    latitude: coordinate.latitude,
    longitude: coordinate.longitude,
    destination: toCoordinate(raw?.destination ?? coordinate),
    currentSpeedKph: Number(raw?.currentSpeedKph ?? raw?.speed_kph ?? 0),
    currentRoadId: String(raw?.currentRoadId ?? 'road-1'),
    assignedRouteId: String(raw?.assignedRouteId ?? fallbackRouteId),
    optimizationMode: toOptimizationMode(raw?.optimizationMode ?? fallbackMode),
    heading: Number(raw?.heading ?? 0),
    routeProgress: Number(raw?.routeProgress ?? raw?.route_progress ?? 0),
    status: raw?.status ?? raw?.traffic_status ?? 'moving',
    color: raw?.color ?? '#3B82F6',
    routePolyline,
  };
}

function mapBackendRoad(raw: any): RoadStat {
  const coords = Array.isArray(raw?.coordinates) ? raw.coordinates.map(toCoordinate) : [];
  const capacity = Number(raw?.maximumCapacity ?? raw?.capacity ?? 1);
  const current = Number(raw?.currentVehicles ?? raw?.vehicle_count ?? 0);

  return {
    roadId: String(raw?.roadId ?? raw?.road_id ?? `road-${Math.random().toString(36).slice(2, 8)}`),
    currentVehicles: current,
    maximumCapacity: capacity,
    averageSpeedKph: Number(raw?.averageSpeedKph ?? raw?.average_speed_kph ?? 0),
    travelTimeMinutes: Number(raw?.travelTimeMinutes ?? raw?.estimated_travel_time_minutes ?? 0),
    congestionPercentage: Number(raw?.congestionPercentage ?? raw?.congestion_level ?? 0),
    co2EstimateKg: Number(raw?.co2EstimateKg ?? raw?.carbon_emission_kg ?? 0),
    roadUtilization: Number(raw?.roadUtilization ?? Math.min(100, (current / Math.max(capacity, 1)) * 100)),
    condition: raw?.condition ?? 'yellow',
    coordinates: coords,
  };
}

function mapBackendTraffic(raw: any, fallbackMode: OptimizationMode): TrafficDashboardData {
  return {
    activeVehicles: Number(raw?.activeVehicles ?? raw?.active_vehicles ?? 0),
    averageSpeedKph: Number(raw?.averageSpeedKph ?? raw?.average_speed_kph ?? 0),
    averageTravelTimeMinutes: Number(raw?.averageTravelTimeMinutes ?? raw?.average_travel_time_minutes ?? 0),
    totalCongestion: Number(raw?.totalCongestion ?? raw?.congestion_score ?? 0),
    roadUtilizationPercent: Number(raw?.roadUtilizationPercent ?? raw?.road_utilization_percent ?? 0),
    carbonEmissionsKg: Number(raw?.carbonEmissionsKg ?? raw?.carbon_emissions_kg ?? 0),
    optimizationMode: toOptimizationMode(raw?.optimizationMode ?? raw?.optimization_mode ?? fallbackMode),
    systemStatus: raw?.systemStatus ?? raw?.system_status ?? 'running',
  };
}

export async function searchBackendPlaces(query: string) {
  return requestJson<BackendSearchResult[]>('/search/', {
    method: 'POST',
    body: JSON.stringify({ query } satisfies SearchPayload),
  });
}

export async function fetchBackendRoutes(payload: RoutesPayload) {
  return requestJson<BackendRouteResponse>('/routes/', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function startBackendSimulation(payload: SimulationStartPayload) {
  const raw = await requestJson<any>('/simulation/start/', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

  const mode = toOptimizationMode(raw?.optimizationMode ?? payload.mode);
  const routeId = String(raw?.simulationId ?? raw?.routeId ?? payload.routeId ?? 'backend-sim');

  const vehicles = Array.isArray(raw?.vehicles)
    ? raw.vehicles.map((item: any) => mapBackendVehicle(item, mode, `${routeId}-0`))
    : [];

  const roads = Array.isArray(raw?.roads)
    ? raw.roads.map((item: any) => mapBackendRoad(item))
    : [];

  const traffic = mapBackendTraffic(raw?.traffic ?? {}, mode);

  const response: BackendSimulationStartResponse = {
    simulationId: routeId,
    vehicles,
    roads,
    traffic,
    optimizationMode: mode,
  };

  return response;
}

export async function stopBackendSimulation() {
  return requestJson<{ status: string }>('/simulation/stop/', {
    method: 'POST',
  });
}

export async function fetchVehicles() {
  const raw = await requestJson<any[]>('/vehicles/');
  return raw.map((item) => mapBackendVehicle(item, 'hybrid', 'backend-route-0'));
}

export async function fetchRoads() {
  const raw = await requestJson<any[]>('/roads/');
  return raw.map((item) => mapBackendRoad(item));
}

export async function fetchTraffic() {
  const raw = await requestJson<any>('/traffic/');
  return mapBackendTraffic(raw, 'hybrid');
}

export async function fetchStatistics() {
  return requestJson<BackendStatisticsResponse>('/statistics/');
}

export async function fetchClassicalRoute() {
  return requestJson('/classical/');
}

export async function fetchQuantumRoute() {
  return requestJson('/quantum/');
}

export { BASE_URL };
