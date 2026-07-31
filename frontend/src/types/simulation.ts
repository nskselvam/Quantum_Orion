import type { Coordinate, RouteProfile } from './navigation';

export type OptimizationMode = 'classical' | 'quantum' | 'hybrid';

export type VehicleStatus = 'moving' | 'stopped' | 'queued' | 'arrived';

export type VehicleType = 'car' | 'taxi' | 'bus' | 'truck' | 'emergency';

export type TrafficPriority = 'low' | 'standard' | 'high' | 'emergency';

export type Vehicle = {
  id: string;
  vehicleType: VehicleType;
  priority: TrafficPriority;
  latitude: number;
  longitude: number;
  destination: Coordinate;
  currentSpeedKph: number;
  currentRoadId: string;
  assignedRouteId: string;
  optimizationMode: OptimizationMode;
  heading: number;
  routeProgress: number;
  status: VehicleStatus;
  color: string;
  routePolyline: Coordinate[];
};

export type RoadCondition = 'green' | 'yellow' | 'orange' | 'red';

export type RoadStat = {
  roadId: string;
  currentVehicles: number;
  maximumCapacity: number;
  averageSpeedKph: number;
  travelTimeMinutes: number;
  congestionPercentage: number;
  co2EstimateKg: number;
  roadUtilization: number;
  condition: RoadCondition;
  coordinates: Coordinate[];
};

export type OptimizationMetrics = {
  travelTimeMinutes: number;
  totalDistanceKm: number;
  congestionScore: number;
  carbonEmissionsKg: number;
  roadUtilizationPercent: number;
  capacityViolations: number;
};

export type SimulationStatus = 'idle' | 'loading' | 'running' | 'optimizing' | 'error';

export type TrafficDashboardData = {
  activeVehicles: number;
  averageSpeedKph: number;
  averageTravelTimeMinutes: number;
  totalCongestion: number;
  roadUtilizationPercent: number;
  carbonEmissionsKg: number;
  optimizationMode: OptimizationMode;
  systemStatus: SimulationStatus;
};

export type OptimizationRoute = {
  id: string;
  profile: RouteProfile;
  label: string;
  distanceMeters: number;
  durationSeconds: number;
  roadType: string;
  coordinates: Coordinate[];
  color: string;
};

export type SimulationSnapshot = {
  vehicles: Vehicle[];
  roads: RoadStat[];
  traffic: TrafficDashboardData;
  routes: OptimizationRoute[];
  optimizationMode: OptimizationMode;
  selectedRouteId: string | null;
  selectedVehicleId: string | null;
  simulationState: SimulationStatus;
  cameraPosition?: Coordinate;
};
