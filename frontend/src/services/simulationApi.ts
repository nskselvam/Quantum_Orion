import type { OptimizationMetrics, RoadStat, TrafficDashboardData, Vehicle } from '../types/simulation';
import { createInitialSimulationState } from '../store/simulationStore';

export type SimulationPayload = {
  vehicles: Vehicle[];
  roads: RoadStat[];
  dashboard: TrafficDashboardData;
  classicalMetrics: OptimizationMetrics;
  quantumMetrics: OptimizationMetrics;
};

export function getMockSimulationPayload(): SimulationPayload {
  return createInitialSimulationState();
}
