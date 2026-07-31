import { useEffect, useMemo, useState } from 'react';
import { advanceVehicle } from '../animations/vehicleMotion';
import { createInitialSimulationState } from '../store/simulationStore';
import type { TrafficDashboardData, Vehicle, RoadStat, OptimizationMetrics } from '../types/simulation';
import { clamp } from '../utils/traffic';

export function useTrafficSimulation() {
  const initialState = useMemo(() => createInitialSimulationState(), []);
  const [vehicles, setVehicles] = useState<Vehicle[]>(initialState.vehicles);
  const [roads, setRoads] = useState<RoadStat[]>(initialState.roads);
  const [dashboard, setDashboard] = useState<TrafficDashboardData>(initialState.dashboard);
  const [classicalMetrics] = useState<OptimizationMetrics>(initialState.classicalMetrics);
  const [quantumMetrics] = useState<OptimizationMetrics>(initialState.quantumMetrics);

  useEffect(() => {
    const timer = setInterval(() => {
      let nextVehicles: Vehicle[] = [];
      let nextRoads: RoadStat[] = [];

      setVehicles((currentVehicles) => {
        nextVehicles = currentVehicles.map((vehicle, index) => {
          const nextVehicle = advanceVehicle(vehicle, 0.01 + (index % 3) * 0.002, vehicle.destinationLabel);
          return {
            ...nextVehicle,
            latitude: vehicle.latitude + Math.sin(index + Date.now() / 1000) * 0.00003,
            longitude: vehicle.longitude + Math.cos(index + Date.now() / 1000) * 0.00003,
            heading: (vehicle.heading + 2 + index * 0.02) % 360,
          };
        });

        return nextVehicles;
      });

      setRoads((currentRoads) => {
        nextRoads = currentRoads.map((road, index) => {
          const congestionLevel = clamp(road.congestionLevel + Math.sin(Date.now() / 2000 + index) * 0.01, 0, 1);
          return {
            ...road,
            congestionLevel,
            vehicleCount: Math.max(0, Math.round(road.vehicleCount + Math.sin(Date.now() / 1500 + index) * 1)),
            averageSpeedKph: 18 + (1 - congestionLevel) * 32,
            estimatedTravelTimeMinutes: 4 + congestionLevel * 12,
            carbonEmissionKg: 0.2 + congestionLevel * 0.9,
          };
        });

        return nextRoads;
      });

      setDashboard((currentDashboard) => ({
        ...currentDashboard,
        activeVehicles: nextVehicles.length || currentDashboard.activeVehicles,
        averageSpeedKph: 26 + Math.sin(Date.now() / 3000) * 7,
        averageTravelTimeMinutes: 16 + Math.cos(Date.now() / 2500) * 2,
        totalCongestion:
          nextRoads.length > 0
            ? nextRoads.reduce((sum, road) => sum + road.congestionLevel, 0) / nextRoads.length
            : currentDashboard.totalCongestion,
        roadUtilizationPercent: 65 + Math.sin(Date.now() / 4000) * 8,
        carbonEmissionsKg: 18.4 + Math.sin(Date.now() / 3000) * 1.5,
        systemStatus: 'running',
      }));
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  return {
    vehicles,
    roads,
    dashboard,
    classicalMetrics,
    quantumMetrics,
  };
}
