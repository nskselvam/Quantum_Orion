import type { Vehicle } from '../types/simulation';

export type Position = {
  latitude: number;
  longitude: number;
};

export function interpolatePosition(start: Position, end: Position, progress: number): Position {
  const clampedProgress = Math.min(Math.max(progress, 0), 1);

  return {
    latitude: start.latitude + (end.latitude - start.latitude) * clampedProgress,
    longitude: start.longitude + (end.longitude - start.longitude) * clampedProgress,
  };
}

export function headingBetween(start: Position, end: Position) {
  const radians = Math.atan2(end.longitude - start.longitude, end.latitude - start.latitude);
  return (radians * 180) / Math.PI;
}

export function advanceVehicle(vehicle: Vehicle, step: number, destinationLabel: string): Vehicle {
  const nextProgress = Math.min(vehicle.routeProgress + step, 1);
  return {
    ...vehicle,
    routeProgress: nextProgress,
    speedKph: 20 + nextProgress * 40,
    destinationLabel,
    status: nextProgress >= 1 ? 'arrived' : 'moving',
  };
}
