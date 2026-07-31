import type { Coordinate, RouteProfile } from './navigation';
import type { OptimizationMode, RoadStat, TrafficDashboardData, Vehicle } from './simulation';

export type BackendSearchResult = {
  displayName: string;
  coordinate: Coordinate;
};

export type BackendRouteSummary = {
  distanceMeters: number;
  durationSeconds: number;
  roadType: string;
  profile: RouteProfile;
  coordinates: Coordinate[];
};

export type BackendRouteResponse = {
  source: string;
  routeId: string;
  routes: BackendRouteSummary[];
  optimizedRoute?: BackendRouteSummary;
  optimizationMode: OptimizationMode;
  quantum?: {
    backend: string;
    score: number;
  };
};

export type BackendSimulationStartResponse = {
  simulationId: string;
  vehicles: Vehicle[];
  roads: RoadStat[];
  traffic: TrafficDashboardData;
  optimizationMode: OptimizationMode;
};

export type BackendStatisticsResponse = {
  activeVehicles: number;
  averageSpeedKph: number;
  averageTravelTimeMinutes: number;
  totalCongestion: number;
  roadUtilizationPercent: number;
  carbonEmissionsKg: number;
  optimizationMode: OptimizationMode;
};
