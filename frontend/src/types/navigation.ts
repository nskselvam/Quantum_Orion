export type Coordinate = {
  latitude: number;
  longitude: number;
};

export type PlaceResult = {
  displayName: string;
  coordinate: Coordinate;
};

export type RouteSummary = {
  distanceMeters: number;
  durationSeconds: number;
};

export type RouteProfile = 'driving' | 'cycling' | 'walking';

export type RouteResponse = {
  coordinates: Coordinate[];
  summary: RouteSummary;
  profile?: RouteProfile;
  source?: string;
  roadType?: string;
  label?: string;
};

export type RouteMode = 'classical' | 'quantum';
export type Coordinate = {
  latitude: number;
  longitude: number;
};

export type PlaceResult = {
  displayName: string;
  coordinate: Coordinate;
};

export type RouteSummary = {
  distanceMeters: number;
  durationSeconds: number;
};

export type RouteProfile = 'driving' | 'cycling' | 'walking';

export type RouteResponse = {
  coordinates: Coordinate[];
  summary: RouteSummary;
  profile?: RouteProfile;
  source?: string;
};

export type RouteMode = 'classical' | 'quantum';
