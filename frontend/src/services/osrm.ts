import type { Coordinate, RouteProfile, RouteResponse } from '../types/navigation';

type OsrmRoute = {
  distance: number;
  duration: number;
  geometry: {
    coordinates: number[][];
  };
};

type OsrmResponse = {
  code: string;
  message?: string;
  routes: OsrmRoute[];
};

const ROUTE_COLORS = ['#3B82F6', '#A855F7', '#14B8A6', '#F97316', '#22C55E'];

const OSRM_ENDPOINTS: Record<RouteProfile, string[]> = {
  driving: [
    'https://router.project-osrm.org/route/v1/driving',
    'https://routing.openstreetmap.de/routed-car/route/v1/driving',
  ],
  cycling: ['https://routing.openstreetmap.de/routed-bike/route/v1/driving'],
  walking: ['https://routing.openstreetmap.de/routed-foot/route/v1/driving'],
};

function toCoordinates(raw: number[][]): Coordinate[] {
  return raw.map(([longitude, latitude]) => ({ latitude, longitude }));
}

function buildRouteResponse(route: OsrmRoute, profile: RouteProfile, source: string): RouteResponse {
  return {
    coordinates: toCoordinates(route.geometry.coordinates),
    summary: {
      distanceMeters: route.distance,
      durationSeconds: route.duration,
    },
    profile,
    source,
    roadType: profile,
    label: `${source} ${profile}`,
  };
}

function dedupeRoutes(routes: RouteResponse[]) {
  const seen = new Set<string>();
  return routes.filter((route) => {
    const points = route.coordinates;
    if (!points.length) return false;
    const picks = [0.15, 0.35, 0.55, 0.75, 0.95].map((ratio) => {
      const index = Math.min(points.length - 1, Math.floor((points.length - 1) * ratio));
      const point = points[index];
      return `${point.latitude.toFixed(5)},${point.longitude.toFixed(5)}`;
    });
    const key = picks.join('|');
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

type NearestResponse = {
  code: string;
  waypoints?: Array<{
    location: [number, number];
  }>;
};

function toNearestBase(routeBaseUrl: string) {
  return routeBaseUrl.replace('/route/v1/driving', '/nearest/v1/driving');
}

async function snapToRoad(routeBaseUrl: string, point: Coordinate) {
  const nearestBase = toNearestBase(routeBaseUrl);
  const url = `${nearestBase}/${point.longitude},${point.latitude}?number=1`;
  const response = await fetchWithTimeout(url, 5000);
  if (!response.ok) return null;
  const data = (await response.json()) as NearestResponse;
  if (data.code !== 'Ok' || !data.waypoints?.length) return null;
  const [longitude, latitude] = data.waypoints[0].location;
  return { latitude, longitude } as Coordinate;
}

async function fetchWithTimeout(url: string, timeoutMs: number) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
      },
    });
  } finally {
    clearTimeout(timeout);
  }
}

export async function getRoutes(origin: Coordinate, destination: Coordinate, profile: RouteProfile) {
  const coordinates = `${origin.longitude},${origin.latitude};${destination.longitude},${destination.latitude}`;
  const query = 'overview=full&geometries=geojson&alternatives=true&steps=true';
  let lastError: string | null = null;

  for (const baseUrl of OSRM_ENDPOINTS[profile]) {
    const url = `${baseUrl}/${coordinates}?${query}`;

    try {
      const response = await fetchWithTimeout(url, 7000);
      if (!response.ok) {
        lastError = `HTTP ${response.status}`;
        continue;
      }

      const data = (await response.json()) as OsrmResponse;
      if (data.code !== 'Ok' || !data.routes?.length) {
        lastError = data.message ?? data.code;
        continue;
      }

      return data.routes.slice(0, 5).map((route, index) => ({
        ...buildRouteResponse(route, profile, index === 0 ? 'Primary' : `Alternative ${index}`),
        label: index === 0 ? 'Primary Route' : `Alternative Route ${index}`,
      }));
    } catch (error) {
      lastError = error instanceof Error ? error.message : 'Routing request failed';
    }
  }

  throw new Error(lastError ? `OSRM unavailable (${lastError})` : 'OSRM unavailable');
}

async function fetchViaRoute(
  baseUrl: string,
  origin: Coordinate,
  via: Coordinate,
  destination: Coordinate,
  profile: RouteProfile,
  source: string
) {
  const coordinates = `${origin.longitude},${origin.latitude};${via.longitude},${via.latitude};${destination.longitude},${destination.latitude}`;
  const query = 'overview=full&geometries=geojson&alternatives=false&steps=true';
  const url = `${baseUrl}/${coordinates}?${query}`;
  const response = await fetchWithTimeout(url, 7000);
  if (!response.ok) return null;
  const data = (await response.json()) as OsrmResponse;
  if (data.code !== 'Ok' || !data.routes?.length) return null;
  return buildRouteResponse(data.routes[0], profile, source);
}

// Builds a richer network when plain alternatives return only one lane.
export async function getNetworkRoutes(origin: Coordinate, destination: Coordinate, profile: RouteProfile, targetCount = 5) {
  const primary = dedupeRoutes(await getRoutes(origin, destination, profile));
  const aggregated: RouteResponse[] = [...primary];

  if (aggregated.length >= targetCount) {
    return aggregated.slice(0, targetCount).map((route, index) => ({
      ...route,
      label: route.label ?? (index === 0 ? 'Primary Route' : `Alternative Route ${index}`),
      source: `Network ${index + 1}`,
      roadType: profile,
      color: ROUTE_COLORS[index % ROUTE_COLORS.length],
    }));
  }

  const midpoint = {
    latitude: (origin.latitude + destination.latitude) / 2,
    longitude: (origin.longitude + destination.longitude) / 2,
  };

  const candidates = [
    { latitude: midpoint.latitude + 0.01, longitude: midpoint.longitude + 0.008 },
    { latitude: midpoint.latitude - 0.01, longitude: midpoint.longitude - 0.008 },
    { latitude: midpoint.latitude + 0.008, longitude: midpoint.longitude - 0.01 },
    { latitude: midpoint.latitude - 0.008, longitude: midpoint.longitude + 0.01 },
    { latitude: midpoint.latitude + 0.014, longitude: midpoint.longitude + 0.012 },
    { latitude: midpoint.latitude - 0.014, longitude: midpoint.longitude - 0.012 },
    { latitude: midpoint.latitude + 0.016, longitude: midpoint.longitude - 0.013 },
    { latitude: midpoint.latitude - 0.016, longitude: midpoint.longitude + 0.013 },
  ];

  for (const endpoint of OSRM_ENDPOINTS[profile]) {
    for (let index = 0; index < candidates.length && aggregated.length < targetCount; index += 1) {
      try {
        const snappedVia = (await snapToRoad(endpoint, candidates[index])) ?? candidates[index];
        const viaRoute = await fetchViaRoute(
          endpoint,
          origin,
          snappedVia,
          destination,
          profile,
          `Detour ${index + 1}`
        );
        if (viaRoute) {
          aggregated.push(viaRoute);
        }
      } catch {
        // Ignore endpoint failures and continue collecting routes.
      }
    }
    if (aggregated.length >= targetCount) break;
  }

  const unique = dedupeRoutes(aggregated);
  return unique
    .slice(0, targetCount)
    .map((route, index) => ({
      ...route,
      label: route.label ?? (index === 0 ? 'Primary Route' : `Alternative Route ${index}`),
      source: `Network ${index + 1}`,
      roadType: profile,
      color: ROUTE_COLORS[index % ROUTE_COLORS.length],
    }));
}
