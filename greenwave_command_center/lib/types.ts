export type District =
  | 'Entire Chennai'
  | 'Egmore'
  | 'T Nagar'
  | 'Anna Nagar'
  | 'Velachery'
  | 'Guindy'
  | 'Tambaram'
  | 'Adyar'
  | 'Mylapore'
  | 'Kodambakkam'
  | 'Porur'
  | 'Chromepet';

export type SignalState = 'green' | 'yellow' | 'red' | 'dark-red';

export interface IntersectionPoint {
  id: string;
  name: string;
  district: District;
  lat: number;
  lng: number;
  roadName: string;
  signalState: SignalState;
  density: number;
  averageSpeedKph: number;
  queueLength: number;
  solver: 'Quantum' | 'Classical Annealing' | 'Deterministic';
  currentPhase: string;
  emergencyVehiclePresent: boolean;
  quboSize: number;
  quboDensity: number;
  optimizationTimeMs: number;
  confidenceScore: number;
  updatedAt: string;
}

export interface ComparisonPayload {
  comparison: {
    num_vehicles: number;
    results: Array<{
      mode: 'classical' | 'hybrid' | 'quantum';
      metrics: {
        total_distance_meters: number;
        total_travel_time_seconds: number;
        average_congestion_score: number;
        average_delay_minutes: number;
        total_emissions_co2_kg: number;
        efficiency_score: number;
      };
      allocation: Array<{ route_id: string; allocated_vehicles: number }>;
      route_preview: {
        route_id: string;
        distance_meters: number;
        travel_time_seconds: number;
        congestion_score: number;
        quantum_backend: string;
      };
    }>;
    assignment_instance: {
      city_graph: {
        name: string;
        node_count: number;
        edge_count: number;
      };
      candidate_count: number;
    };
    classical_baseline: {
      method: string;
      shared_instance: boolean;
    };
    rankings: Record<string, string>;
    quantum_implementation: {
      backend: string;
      assignment_backend: string;
      qubo_variables: number;
      ising_terms_h: number;
      ising_terms_j: number;
    };
    performance_benchmark: {
      runs: number;
      avg_time_ms: number;
      success_rate_percent: number;
      arg_height: number;
      avg_error: number;
      best_height: number;
      worst_height: number;
      global_min: number;
    };
  };
}

export interface SystemHealth {
  status: 'ok' | 'degraded';
  dependencies: {
    cpp: { available: boolean };
    ml: { available: boolean };
    quantum: { available: boolean };
  };
}

export interface BackendStats {
  activeVehicles: number;
  averageSpeedKph: number;
  averageTravelTimeMinutes: number;
  totalCongestion: number;
  roadUtilizationPercent: number;
  carbonEmissionsKg: number;
  optimizationMode: string;
}

export interface BackendRoad {
  id: number;
  road_id: string;
  vehicle_count: number;
  capacity: number;
  congestion_level: number;
  average_speed_kph: number;
  estimated_travel_time_minutes: number;
  carbon_emission_kg: number;
  condition: string;
  created_at: string;
}

export interface BackendVehicle {
  id: number;
  vehicle_id: string;
  latitude: number;
  longitude: number;
  speed_kph: number;
  heading: number;
  route_progress: number;
  destination_label: string;
  traffic_status: string;
  created_at: string;
}

export interface BackendTrafficSnapshot {
  id: number;
  active_vehicles: number;
  average_speed_kph: number;
  average_travel_time_minutes: number;
  congestion_score: number;
  road_utilization_percent: number;
  carbon_emissions_kg: number;
  optimization_mode: string;
  system_status: string;
  created_at: string;
}
