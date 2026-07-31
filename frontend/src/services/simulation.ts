import type { Coordinate, RouteProfile } from '../types/navigation';
import type { BackendRouteResponse } from '../types/backend';
import type { OptimizationMode, SimulationSnapshot } from '../types/simulation';
import { getRoadCondition } from '../utils/traffic';

export type SimulationRequest = {
  origin: Coordinate;
  destination: Coordinate;
  mode: OptimizationMode;
  profile: RouteProfile;
};

export function createSimulationSnapshot(
  routeResponse: BackendRouteResponse,
  mode: OptimizationMode
): SimulationSnapshot {
  const routes = routeResponse.routes.map((route, index) => ({
    id: `${routeResponse.routeId}-${index}`,
    profile: route.profile,
    label: index === 0 ? 'Primary Route' : `Alternative Route ${index}`,
    distanceMeters: route.distanceMeters,
    durationSeconds: route.durationSeconds,
    roadType: route.roadType,
    coordinates: route.coordinates,
    color: index === 0 ? '#3B82F6' : index === 1 ? '#A855F7' : '#14B8A6',
  }));

  const baseVehicles = Array.from({ length: 100 }, (_, index) => {
    const route = routes[index % routes.length] ?? routes[0];
    const coordinate = route.coordinates[index % route.coordinates.length] ?? route.coordinates[0];

    return {
      id: `vehicle-${index + 1}`,
      vehicleType: ['car', 'taxi', 'bus', 'truck', 'emergency'][index % 5] as const,
      priority: index % 17 === 0 ? 'emergency' : index % 7 === 0 ? 'high' : 'standard',
      latitude: coordinate.latitude,
      longitude: coordinate.longitude,
      destination: route.coordinates[route.coordinates.length - 1] ?? coordinate,
      currentSpeedKph: 28 + (index % 8) * 4,
      currentRoadId: `road-${(index % 18) + 1}`,
      assignedRouteId: route.id,
      optimizationMode: mode,
      heading: (index * 21) % 360,
      routeProgress: (index % 100) / 100,
      status: index % 9 === 0 ? 'queued' : 'moving',
      color: route.color,
      routePolyline: route.coordinates,
    };
  });

  const roads = Array.from({ length: 18 }, (_, index) => {
    const congestion = Math.min(1, 0.18 + (index / 22) + (mode === 'quantum' ? -0.05 : 0.04));
    return {
      roadId: `road-${index + 1}`,
      currentVehicles: 4 + (index % 12),
      maximumCapacity: 14 + (index % 6),
      averageSpeedKph: 16 + (1 - congestion) * 38,
      travelTimeMinutes: 4 + congestion * 14,
      congestionPercentage: congestion,
      co2EstimateKg: 0.2 + congestion * 1.1,
      roadUtilization: Math.min(100, 42 + congestion * 58),
      condition: getRoadCondition(congestion),
      coordinates: routes[0]?.coordinates.slice(0, 2) ?? [],
    };
  });

  return {
    vehicles: baseVehicles,
    roads,
    traffic: {
      activeVehicles: baseVehicles.length,
      averageSpeedKph: 31,
      averageTravelTimeMinutes: 18,
      totalCongestion: 0.42,
      roadUtilizationPercent: 66,
      carbonEmissionsKg: 18.7,
      optimizationMode: mode,
      systemStatus: 'running',
    },
    routes,
    optimizationMode: mode,
    selectedRouteId: routes[0]?.id ?? null,
    selectedVehicleId: baseVehicles[0]?.id ?? null,
    simulationState: 'running',
  };
}
