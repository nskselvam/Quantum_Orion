import type { RoadCondition } from '../types/simulation';

export function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

export function getRoadCondition(congestionLevel: number): RoadCondition {
  if (congestionLevel < 0.25) return 'green';
  if (congestionLevel < 0.5) return 'yellow';
  if (congestionLevel < 0.75) return 'orange';
  return 'red';
}

export function getRoadColor(congestionLevel: number) {
  switch (getRoadCondition(congestionLevel)) {
    case 'green':
      return '#22C55E';
    case 'yellow':
      return '#EAB308';
    case 'orange':
      return '#F97316';
    case 'red':
    default:
      return '#EF4444';
  }
}

export function getVehicleColor(type: string) {
  switch (type) {
    case 'taxi':
      return '#22C55E';
    case 'bus':
      return '#FACC15';
    case 'truck':
      return '#F97316';
    case 'emergency':
      return '#DC2626';
    case 'car':
    default:
      return '#2563EB';
  }
}

export function formatDistanceKm(distanceKm: number) {
  return `${distanceKm.toFixed(2)} km`;
}

export function formatMinutes(minutes: number) {
  return `${Math.round(minutes)} min`;
}

export function formatSpeed(speedKph: number) {
  return `${speedKph.toFixed(0)} km/h`;
}
