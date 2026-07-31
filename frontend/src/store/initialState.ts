import { DEFAULT_REGION } from '../constants/mapConstants';
import { createSimulationSnapshot } from '../services/simulation';
import type { OptimizationMode } from '../types/simulation';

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

export function createInitialSimulationState() {
  return createSimulationSnapshot(seedRoute as any, 'hybrid');
}
