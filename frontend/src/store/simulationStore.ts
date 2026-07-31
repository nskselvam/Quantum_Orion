import { create } from 'zustand';
import { DEFAULT_REGION } from '../constants/mapConstants';
import { createSimulationSnapshot } from '../services/simulation';
import type { OptimizationMode, OptimizationRoute, RoadStat, SimulationSnapshot, Vehicle } from '../types/simulation';

const seedRoute = {
  routeId: 'seed-route',
  source: 'seed',
  optimizationMode: 'hybrid' as OptimizationMode,
  routes: [
    {
      distanceMeters: 15200,
      durationSeconds: 1140,
      roadType: 'arterial',
      profile: 'driving' as const,
      coordinates: [
        { latitude: DEFAULT_REGION.latitude, longitude: DEFAULT_REGION.longitude },
        { latitude: DEFAULT_REGION.latitude + 0.01, longitude: DEFAULT_REGION.longitude + 0.01 },
        { latitude: DEFAULT_REGION.latitude + 0.017, longitude: DEFAULT_REGION.longitude + 0.018 },
      ],
    },
    {
      distanceMeters: 16800,
      durationSeconds: 1280,
      roadType: 'collector',
      profile: 'driving' as const,
      coordinates: [
        { latitude: DEFAULT_REGION.latitude, longitude: DEFAULT_REGION.longitude },
        { latitude: DEFAULT_REGION.latitude + 0.005, longitude: DEFAULT_REGION.longitude + 0.018 },
        { latitude: DEFAULT_REGION.latitude + 0.017, longitude: DEFAULT_REGION.longitude + 0.016 },
      ],
    },
    {
      distanceMeters: 18400,
      durationSeconds: 1395,
      roadType: 'local',
      profile: 'driving' as const,
      coordinates: [
        { latitude: DEFAULT_REGION.latitude, longitude: DEFAULT_REGION.longitude },
        { latitude: DEFAULT_REGION.latitude - 0.006, longitude: DEFAULT_REGION.longitude + 0.008 },
        { latitude: DEFAULT_REGION.latitude + 0.012, longitude: DEFAULT_REGION.longitude + 0.02 },
      ],
    },
  ],
};

type SimulationStore = SimulationSnapshot & {
  setVehicles: (vehicles: Vehicle[]) => void;
  setRoads: (roads: RoadStat[]) => void;
  setRoutes: (routes: OptimizationRoute[]) => void;
  setOptimizationMode: (mode: OptimizationMode) => void;
  setSelectedRouteId: (routeId: string | null) => void;
  setSelectedVehicleId: (vehicleId: string | null) => void;
  setSimulationState: (state: SimulationSnapshot['simulationState']) => void;
  patchTraffic: (traffic: Partial<SimulationSnapshot['traffic']>) => void;
  updateVehiclePositions: (deltaSeconds: number) => void;
  reset: () => void;
};

const initialState = createSimulationSnapshot(seedRoute as any, 'hybrid');

export const useSimulationStore = create<SimulationStore>()((set) => ({
  ...initialState,
  setVehicles: (vehicles) => set({ vehicles }),
  setRoads: (roads) => set({ roads }),
  setRoutes: (routes) => set({ routes }),
  setOptimizationMode: (optimizationMode) =>
    set((state) => ({
      optimizationMode,
      traffic: {
        ...state.traffic,
        optimizationMode,
      },
    })),
  setSelectedRouteId: (selectedRouteId) => set({ selectedRouteId }),
  setSelectedVehicleId: (selectedVehicleId) => set({ selectedVehicleId }),
  setSimulationState: (simulationState) =>
    set((state) => ({
      simulationState,
      traffic: {
        ...state.traffic,
        systemStatus: simulationState,
      },
    })),
  patchTraffic: (traffic) =>
    set((state) => ({
      traffic: {
        ...state.traffic,
        ...traffic,
      },
    })),
  updateVehiclePositions: (deltaSeconds: number) =>
    set((state) => {
      const roadMidpoints = state.roads
        .filter((road) => Array.isArray(road.coordinates) && road.coordinates.length > 0)
        .map((road) => {
          const start = road.coordinates[0];
          const end = road.coordinates[road.coordinates.length - 1] ?? start;
          return {
            congestion: road.congestionPercentage,
            latitude: (start.latitude + end.latitude) / 2,
            longitude: (start.longitude + end.longitude) / 2,
          };
        });

      const getLocalCongestion = (latitude: number, longitude: number) => {
        if (!roadMidpoints.length) return 0.35;

        let nearest = roadMidpoints[0];
        let nearestDistance = Number.POSITIVE_INFINITY;

        for (const road of roadMidpoints) {
          const dLat = latitude - road.latitude;
          const dLng = longitude - road.longitude;
          const distanceSq = dLat * dLat + dLng * dLng;
          if (distanceSq < nearestDistance) {
            nearestDistance = distanceSq;
            nearest = road;
          }
        }

        return nearest.congestion;
      };

      const updatedVehicles = state.vehicles.map((vehicle) => {
        if (!vehicle.routePolyline || vehicle.routePolyline.length < 2) {
          return vehicle;
        }

        // Scale movement so animation is clearly visible in mobile demos.
        const SIMULATION_SPEED_MULTIPLIER = 24;
        const localCongestion = getLocalCongestion(vehicle.latitude, vehicle.longitude);
        const congestionSpeedFactor = Math.max(0.18, 1 - localCongestion * 1.05);
        let nextStatus: Vehicle['status'] = 'moving';
        if (localCongestion >= 0.8) {
          nextStatus = 'queued';
        } else if (localCongestion >= 0.65) {
          nextStatus = 'stopped';
        }

        // Calculate movement speed (adjust based on deltaSeconds and current speed)
        const speedMs = vehicle.currentSpeedKph / 3.6; // Convert km/h to m/s
        const speedPerFrame =
          speedMs * deltaSeconds * SIMULATION_SPEED_MULTIPLIER * congestionSpeedFactor; // Distance to travel this frame

        // Estimate polyline length (approximate)
        let totalDistance = 0;
        for (let i = 0; i < vehicle.routePolyline.length - 1; i++) {
          const dx = vehicle.routePolyline[i + 1].latitude - vehicle.routePolyline[i].latitude;
          const dy = vehicle.routePolyline[i + 1].longitude - vehicle.routePolyline[i].longitude;
          // Rough estimate: 1 degree ≈ 111km at equator
          totalDistance += Math.sqrt(dx * dx + dy * dy) * 111000;
        }

        if (totalDistance === 0) {
          return vehicle;
        }

        // Update progress
        const currentDistance = vehicle.routeProgress * totalDistance;
        const newDistance = currentDistance + speedPerFrame;
        const newProgress = (newDistance / totalDistance) % 1;

        // Find new position on route based on newProgress
        let distanceTraveled = 0;
        let newLatitude = vehicle.latitude;
        let newLongitude = vehicle.longitude;

        for (let i = 0; i < vehicle.routePolyline.length - 1; i++) {
          const start = vehicle.routePolyline[i];
          const end = vehicle.routePolyline[i + 1];

          const dx = end.latitude - start.latitude;
          const dy = end.longitude - start.longitude;
          const segmentDistance = Math.sqrt(dx * dx + dy * dy) * 111000;

          const segmentProgress = newProgress * totalDistance;

          if (distanceTraveled + segmentDistance >= segmentProgress) {
            const ratio = (segmentProgress - distanceTraveled) / segmentDistance;
            newLatitude = start.latitude + dx * ratio;
            newLongitude = start.longitude + dy * ratio;
            break;
          }

          distanceTraveled += segmentDistance;
        }

        return {
          ...vehicle,
          latitude: newLatitude,
          longitude: newLongitude,
          routeProgress: newProgress,
          status: nextStatus,
        };
      });

      return { vehicles: updatedVehicles };
    }),
  reset: () => set(initialState),
}));
