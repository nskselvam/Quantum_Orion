import type { Coordinate, PlaceResult } from '../types/navigation';

type NominatimSearchResult = {
  display_name: string;
  lat: string;
  lon: string;
};

type NominatimReverseResult = {
  display_name: string;
};

const NOMINATIM_URL = 'https://nominatim.openstreetmap.org/search';
const NOMINATIM_REVERSE_URL = 'https://nominatim.openstreetmap.org/reverse';

export async function searchPlaces(query: string): Promise<PlaceResult[]> {
  if (query.trim().length < 2) return [];

  const url = `${NOMINATIM_URL}?q=${encodeURIComponent(query)}&format=jsonv2&limit=6`;
  const response = await fetch(url, {
    headers: { Accept: 'application/json' },
  });

  if (!response.ok) {
    throw new Error('Unable to search places right now.');
  }

  const results = (await response.json()) as NominatimSearchResult[];
  return results.map((item) => ({
    displayName: item.display_name,
    coordinate: {
      latitude: Number(item.lat),
      longitude: Number(item.lon),
    },
  }));
}

export async function reverseGeocode(coordinate: Coordinate): Promise<string | null> {
  const url = `${NOMINATIM_REVERSE_URL}?lat=${coordinate.latitude}&lon=${coordinate.longitude}&format=jsonv2`;
  const response = await fetch(url, {
    headers: { Accept: 'application/json' },
  });

  if (!response.ok) return null;

  const result = (await response.json()) as NominatimReverseResult;
  return result.display_name ?? null;
}
