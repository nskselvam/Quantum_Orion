import type { Coordinate as MapCoordinate } from '../types/navigation';

export const DEFAULT_REGION = {
  latitude: 13.0815,
  longitude: 80.2745,
  latitudeDelta: 0.018,
  longitudeDelta: 0.018,
};

export const CITY_CENTER: MapCoordinate = {
  latitude: 13.0815,
  longitude: 80.2745,
};

export const VEHICLE_TYPE_COLORS = {
  car: '#1D4ED8',
  taxi: '#22C55E',
  bus: '#FACC15',
  truck: '#F97316',
  emergency: '#DC2626',
} as const;

export const ROUTE_COLORS = {
  primary: '#3B82F6',
  alternative1: '#A855F7',
  alternative2: '#14B8A6',
  classical: '#2563EB',
  quantum: '#A855F7',
  selected: '#F59E0B',
} as const;
