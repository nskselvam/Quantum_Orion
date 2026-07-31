import React, { useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { searchPlaces } from '../../services/geocoding';
import type { PlaceResult } from '../../types/navigation';
import { useSimulationStore } from '../../store/simulationStore';

type SearchOverlayProps = {
  label: string;
  placeholder: string;
  onSelect: (place: PlaceResult) => void;
};

function parseCoordinateInput(text: string) {
  const cleaned = text.trim();
  const match = cleaned.match(/^\s*(-?\d+(?:\.\d+)?)\s*[,:\s]\s*(-?\d+(?:\.\d+)?)\s*$/);
  if (!match) return null;

  const first = Number(match[1]);
  const second = Number(match[2]);
  if (Number.isNaN(first) || Number.isNaN(second)) return null;

  return Math.abs(first) <= 90
    ? { latitude: first, longitude: second }
    : { latitude: second, longitude: first };
}

export default function SearchOverlay({ label, placeholder, onSelect }: SearchOverlayProps) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const setSelectedVehicleId = useSimulationStore((state) => state.setSelectedVehicleId);

  const coordinate = useMemo(() => parseCoordinateInput(query), [query]);

  const searchQuery = useQuery({
    queryKey: ['nominatim-search', query],
    queryFn: async () => searchPlaces(query),
    enabled: open && !coordinate && query.trim().length >= 2,
    staleTime: 30_000,
  });

  const results = coordinate
    ? [
        {
          displayName: `Lat ${coordinate.latitude.toFixed(6)}, Lng ${coordinate.longitude.toFixed(6)}`,
          coordinate,
        },
      ]
    : searchQuery.data ?? [];

  useEffect(() => {
    if (!coordinate) return;
    onSelect({
      displayName: `Lat ${coordinate.latitude.toFixed(6)}, Lng ${coordinate.longitude.toFixed(6)}`,
      coordinate,
    });
  }, [coordinate, onSelect]);

  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        value={query}
        onChangeText={setQuery}
        onFocus={() => setOpen(true)}
        placeholder={placeholder}
        placeholderTextColor="#9CA3AF"
        style={styles.input}
      />
      {open && results.length > 0 ? (
        <View style={styles.dropdown}>
          <FlatList
            data={results}
            keyboardShouldPersistTaps="handled"
            keyExtractor={(item, index) => `${item.displayName}-${index}`}
            renderItem={({ item }) => (
              <Pressable
                style={styles.result}
                onPress={() => {
                  setQuery(item.displayName);
                  setOpen(false);
                  setSelectedVehicleId(null);
                  onSelect(item);
                }}
              >
                <Text numberOfLines={2} style={styles.resultText}>
                  {item.displayName}
                </Text>
              </Pressable>
            )}
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 8,
  },
  label: {
    color: '#D1D5DB',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  input: {
    backgroundColor: 'rgba(17, 24, 39, 0.88)',
    borderColor: 'rgba(255,255,255,0.14)',
    borderWidth: 1,
    borderRadius: 16,
    color: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
  },
  dropdown: {
    backgroundColor: 'rgba(15, 23, 42, 0.98)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    overflow: 'hidden',
    maxHeight: 220,
  },
  result: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.08)',
  },
  resultText: {
    color: '#F9FAFB',
    fontSize: 13,
  },
});
