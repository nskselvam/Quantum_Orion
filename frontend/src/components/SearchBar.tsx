import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { reverseGeocode, searchPlaces } from '../services/geocoding';
import type { Coordinate, PlaceResult } from '../types/navigation';

type SearchBarProps = {
  label: string;
  placeholder: string;
  onSelect: (place: PlaceResult) => void;
};

function formatCoordinateLabel(coordinate: Coordinate) {
  return `Lat ${coordinate.latitude.toFixed(6)}, Lng ${coordinate.longitude.toFixed(6)}`;
}

function parseCoordinateInput(text: string): Coordinate | null {
  const cleaned = text.trim();
  if (!cleaned) {
    return null;
  }

  const coordinatePattern =
    /^\s*(-?\d+(?:\.\d+)?)\s*[,\s]\s*(-?\d+(?:\.\d+)?)\s*$/;
  const matched = cleaned.match(coordinatePattern);

  if (!matched) {
    return null;
  }

  const first = Number(matched[1]);
  const second = Number(matched[2]);

  if (Number.isNaN(first) || Number.isNaN(second)) {
    return null;
  }

  const firstCanBeLat = Math.abs(first) <= 90;
  const firstCanBeLng = Math.abs(first) <= 180;
  const secondCanBeLat = Math.abs(second) <= 90;
  const secondCanBeLng = Math.abs(second) <= 180;

  if (firstCanBeLat && secondCanBeLng) {
    return {
      latitude: first,
      longitude: second,
    };
  }

  if (firstCanBeLng && secondCanBeLat) {
    return {
      latitude: second,
      longitude: first,
    };
  }

  return null;
}

export default function SearchBar({
  label,
  placeholder,
  onSelect,
}: SearchBarProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<PlaceResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const handler = setTimeout(async () => {
      const text = query.trim();

      const parsedCoordinate = parseCoordinateInput(text);
      if (parsedCoordinate) {
        const coordinateEntry: PlaceResult = {
          displayName: formatCoordinateLabel(parsedCoordinate),
          coordinate: parsedCoordinate,
        };

        setLoading(true);
        try {
          const fullLocation = await reverseGeocode(parsedCoordinate);
          if (fullLocation) {
            setResults([
              {
                ...coordinateEntry,
                displayName: `${fullLocation} (${formatCoordinateLabel(parsedCoordinate)})`,
              },
            ]);
          } else {
            setResults([coordinateEntry]);
          }
        } catch {
          setResults([coordinateEntry]);
        } finally {
          setLoading(false);
        }
        return;
      }

      if (text.length < 3) {
        setResults([]);
        return;
      }

      setLoading(true);
      try {
        const places = await searchPlaces(text);
        setResults(places);
      } catch {
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 350);

    return () => clearTimeout(handler);
  }, [query]);

  const suggestionsVisible = useMemo(
    () => open && (results.length > 0 || loading),
    [open, results.length, loading]
  );

  return (
    <View style={styles.wrapper}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        value={query}
        onChangeText={setQuery}
        onFocus={() => setOpen(true)}
        placeholder={`${placeholder} or paste: 13.0827, 80.2707`}
        placeholderTextColor="#9FA7B8"
        style={styles.input}
      />
      {loading ? <ActivityIndicator style={styles.spinner} color="#1a73e8" /> : null}

      {suggestionsVisible ? (
        <View style={styles.dropdown}>
          <FlatList
            keyboardShouldPersistTaps="handled"
            data={results}
            keyExtractor={(item, index) =>
              `${item.displayName}-${item.coordinate.latitude}-${item.coordinate.longitude}-${index}`
            }
            renderItem={({ item }) => (
              <Pressable
                style={styles.option}
                onPress={() => {
                  setQuery(item.displayName);
                  setOpen(false);
                  setResults([]);
                  onSelect(item);
                }}
              >
                <Text numberOfLines={2} style={styles.optionText}>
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
  wrapper: {
    marginBottom: 12,
  },
  label: {
    color: '#D4E0F9',
    fontSize: 12,
    letterSpacing: 0.5,
    marginBottom: 6,
    fontWeight: '600',
  },
  input: {
    backgroundColor: '#1a1f36',
    borderColor: '#2c3356',
    borderWidth: 1,
    borderRadius: 12,
    color: '#f4f7ff',
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
  },
  spinner: {
    position: 'absolute',
    right: 12,
    top: 35,
  },
  dropdown: {
    marginTop: 6,
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#2c3356',
    maxHeight: 200,
    backgroundColor: '#12182E',
  },
  option: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#202a4a',
  },
  optionText: {
    color: '#E6EDFF',
    fontSize: 13,
  },
});
