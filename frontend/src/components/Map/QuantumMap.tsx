import React, { memo, useEffect, useMemo, useRef } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import MapView, { Marker, Polyline, PROVIDER_GOOGLE } from 'react-native-maps';
import type { Region } from 'react-native-maps';
import { DEFAULT_REGION } from '../../constants/mapConstants';
import { useSimulationStore } from '../../store/simulationStore';
import type { Coordinate } from '../../types/navigation';
import { getRoadColor, getVehicleColor } from '../../utils/traffic';

type SelectionMode = 'source' | 'destination' | null;

type QuantumMapProps = {
  region?: Region;
  intersectionCount?: number;
  selectionMode?: SelectionMode;
  onLocationSelected?: (coordinate: Coordinate, mode: SelectionMode) => void;
  sourceLocation?: Coordinate | null;
  destinationLocation?: Coordinate | null;
};

function VehicleMarker({ coordinate, color }: { coordinate: Coordinate; color: string }) {
  return (
    <Marker
      coordinate={coordinate}
      anchor={{ x: 0.5, y: 0.5 }}
      tracksViewChanges
    >
      <View style={[styles.vehicleDot, { backgroundColor: color }]} />
    </Marker>
  );
}

function LocationPinMarker({
  coordinate,
  type,
}: {
  coordinate: Coordinate;
  type: 'source' | 'destination';
}) {
  return (
    <Marker
      coordinate={coordinate}
      pinColor={type === 'source' ? '#22C55E' : '#F97316'}
      title={type === 'source' ? 'Source' : 'Destination'}
      tracksViewChanges
    />
  );
}

function QuantumMap({
  region,
  intersectionCount = 23,
  selectionMode = null,
  onLocationSelected,
  sourceLocation,
  destinationLocation,
}: QuantumMapProps) {
  const mapRef = useRef<MapView | null>(null);
  const routes = useSimulationStore((state) => state.routes);
  const vehicles = useSimulationStore((state) => state.vehicles);
  const roads = useSimulationStore((state) => state.roads);
  const selectedRouteId = useSimulationStore((state) => state.selectedRouteId);
  const selectedVehicleId = useSimulationStore((state) => state.selectedVehicleId);
  const setSelectedRouteId = useSimulationStore((state) => state.setSelectedRouteId);

  const initialRegion = useMemo(() => region ?? DEFAULT_REGION, [region]);
  const selectedRoute = useMemo(
    () => routes.find((route) => route.id === selectedRouteId) ?? routes[0] ?? null,
    [routes, selectedRouteId]
  );

  const graphNodes = useMemo(() => {
    if (!roads.length) {
      return selectedRoute?.coordinates ?? [];
    }

    const nodes: Coordinate[] = [];
    const seen = new Set<string>();
    roads.forEach((road) => {
      road.coordinates.forEach((point) => {
        const key = `${point.latitude.toFixed(6)}|${point.longitude.toFixed(6)}`;
        if (!seen.has(key)) {
          seen.add(key);
          nodes.push(point);
        }
      });
    });
    return nodes;
  }, [roads, selectedRoute]);

  const intersections = useMemo(() => {
    const points = graphNodes.length ? graphNodes : selectedRoute?.coordinates ?? [];
    if (points.length <= 2) return points;

    const count = Math.max(2, Math.min(intersectionCount, points.length));
    return Array.from({ length: count }, (_, index) => {
      const ratio = count === 1 ? 0 : index / (count - 1);
      const pointIndex = Math.min(points.length - 1, Math.floor(ratio * (points.length - 1)));
      return points[pointIndex];
    });
  }, [graphNodes, intersectionCount, selectedRoute]);

  const jamRoads = useMemo(
    () => roads.filter((road) => road.congestionPercentage >= 0.72 && road.coordinates.length >= 2),
    [roads]
  );

  const jamMarkers = useMemo(() => {
    const MAX_JAM_BADGES = 6;
    const MIN_GAP_DEGREES = 0.0012; // ~130m spacing to avoid stacked badges

    const candidates = jamRoads
      .map((road) => {
        const midIndex = Math.floor(road.coordinates.length / 2);
        return {
          roadId: road.roadId,
          coordinate: road.coordinates[midIndex],
          congestion: road.congestionPercentage,
        };
      })
      .sort((a, b) => b.congestion - a.congestion);

    const chosen: Array<{ roadId: string; coordinate: Coordinate }> = [];

    for (const candidate of candidates) {
      const tooClose = chosen.some((item) => {
        const dLat = item.coordinate.latitude - candidate.coordinate.latitude;
        const dLng = item.coordinate.longitude - candidate.coordinate.longitude;
        return Math.sqrt(dLat * dLat + dLng * dLng) < MIN_GAP_DEGREES;
      });

      if (!tooClose) {
        chosen.push({ roadId: candidate.roadId, coordinate: candidate.coordinate });
      }

      if (chosen.length >= MAX_JAM_BADGES) break;
    }

    return chosen;
  }, [jamRoads]);

  useEffect(() => {
    if (!mapRef.current || !routes.length) return;

    const routePoints = routes.flatMap((route) => route.coordinates);
    const roadPoints = roads.flatMap((road) => road.coordinates);
    const points = [...routePoints, ...roadPoints];
    if (!points.length) return;

    mapRef.current.fitToCoordinates(points, {
      animated: true,
      edgePadding: { top: 160, right: 36, bottom: 200, left: 36 },
    });
  }, [routes]);

  const handleMapReady = () => {
    // Map is ready - 3D buildings will display automatically
    // Users can rotate/tilt with two-finger gestures
  };

  const handleMapPress = (e: any) => {
    if (!selectionMode || !onLocationSelected) return;

    const { latitude, longitude } = e.nativeEvent.coordinate;
    onLocationSelected({ latitude, longitude }, selectionMode);
  };

  return (
    <MapView
      ref={mapRef}
      provider={PROVIDER_GOOGLE}
      style={StyleSheet.absoluteFillObject}
      initialRegion={initialRegion}
      showsCompass={false}
      mapType="satellite"
      showsPointsOfInterest={true}
      showsBuildings={true}
      toolbarEnabled={false}
      rotateEnabled={true}
      pitchEnabled={true}
      scrollEnabled={true}
      zoomEnabled={true}
      minZoomLevel={5}
      maxZoomLevel={20}
      loadingEnabled
      onPress={selectionMode ? handleMapPress : undefined}
      onLongPress={selectionMode ? handleMapPress : undefined}
      onMapReady={handleMapReady}
    >
      {!selectionMode && roads.map((road) => (
        <Polyline
          key={road.roadId}
          coordinates={road.coordinates}
          strokeColor={getRoadColor(road.congestionPercentage)}
          strokeWidth={selectedRouteId ? 3 : 2}
        />
      ))}

      {!selectionMode && jamRoads.map((road) => (
        <Polyline
          key={`jam-${road.roadId}`}
          coordinates={road.coordinates}
          strokeColor="rgba(239, 68, 68, 0.92)"
          strokeWidth={7}
          lineDashPattern={[2, 8]}
        />
      ))}

      {!selectionMode && jamMarkers.map((jam) => (
        <Marker
          key={`jam-marker-${jam.roadId}`}
          coordinate={jam.coordinate}
          tracksViewChanges={false}
          anchor={{ x: 0.5, y: 0.5 }}
        >
          <View style={styles.jamBadge}>
            <Text style={styles.jamBadgeText}>JAM</Text>
          </View>
        </Marker>
      ))}

      {!selectionMode && routes.map((route) => (
        <Polyline
          key={route.id}
          coordinates={route.coordinates}
          strokeColor={route.id === selectedRouteId ? route.color : `${route.color}AA`}
          strokeWidth={route.id === selectedRouteId ? 5 : 3}
          lineDashPattern={route.id === selectedRouteId ? undefined : [8, 8]}
          tappable={!selectionMode}
          onPress={selectionMode ? undefined : () => setSelectedRouteId(route.id)}
        />
      ))}

      {!selectionMode && intersections.map((intersection, index) => (
        <Marker
          key={`intersection-${index}`}
          coordinate={intersection}
          tracksViewChanges={false}
          anchor={{ x: 0.5, y: 0.5 }}
        >
          <View style={styles.intersectionMarkerWrap}>
            <View style={styles.intersectionLabelChip}>
              <Text style={styles.intersectionLabelText}>
                {index < 12
                  ? `S${index + 1}`
                  : index >= intersections.length - 12
                    ? `D${index - (intersections.length - 12) + 1}`
                    : `M${index - 11}`}
              </Text>
            </View>
            <View
              style={[
                styles.intersectionDot,
                index < 12
                  ? styles.intersectionSource
                  : index >= intersections.length - 12
                    ? styles.intersectionDestination
                    : styles.intersectionMid,
              ]}
            />
          </View>
        </Marker>
      ))}

      {!selectionMode && vehicles.slice(0, 100).map((vehicle) => {
        const coordinate = { latitude: vehicle.latitude, longitude: vehicle.longitude };
        const color =
          selectedVehicleId === vehicle.id
            ? '#FFFFFF'
            : vehicle.status === 'queued'
              ? '#EF4444'
              : vehicle.status === 'stopped'
                ? '#F97316'
                : getVehicleColor(vehicle.vehicleType);

        return (
          <VehicleMarker
            key={vehicle.id}
            coordinate={coordinate}
            color={color}
          />
        );
      })}

      {sourceLocation && (
        <LocationPinMarker coordinate={sourceLocation} type="source" />
      )}

      {destinationLocation && (
        <LocationPinMarker coordinate={destinationLocation} type="destination" />
      )}

      {!sourceLocation && (
        <Marker
          coordinate={selectedRoute?.coordinates[0] ?? { latitude: 13.0815, longitude: 80.2745 }}
          tracksViewChanges={false}
        >
          <Image source={{ uri: 'https://cdn-icons-png.flaticon.com/512/684/684908.png' }} style={styles.locationDot} />
        </Marker>
      )}

      {!destinationLocation && selectedRoute?.coordinates.length ? (
        <Marker
          coordinate={selectedRoute.coordinates[selectedRoute.coordinates.length - 1]}
          tracksViewChanges={false}
          pinColor="#22C55E"
        />
      ) : null}
    </MapView>
  );
}

const styles = StyleSheet.create({
  vehicleDot: {
    width: 8,
    height: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#FFFFFF',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 1,
    elevation: 2,
  },
  locationDot: {
    width: 26,
    height: 26,
  },
  intersectionMarkerWrap: {
    alignItems: 'center',
    gap: 2,
  },
  intersectionLabelChip: {
    minWidth: 18,
    borderRadius: 7,
    backgroundColor: 'rgba(2, 6, 23, 0.85)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.4)',
    paddingHorizontal: 4,
    paddingVertical: 1,
  },
  intersectionLabelText: {
    color: '#E2E8F0',
    fontSize: 8,
    fontWeight: '800',
    textAlign: 'center',
  },
  intersectionDot: {
    width: 8,
    height: 8,
    borderRadius: 8,
    borderColor: '#111827',
    borderWidth: 1,
  },
  intersectionSource: {
    backgroundColor: '#22C55E',
  },
  intersectionDestination: {
    backgroundColor: '#F97316',
  },
  intersectionMid: {
    backgroundColor: '#FBBF24',
  },
  jamBadge: {
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 3,
    backgroundColor: 'rgba(127, 29, 29, 0.95)',
    borderWidth: 1,
    borderColor: 'rgba(254, 202, 202, 0.85)',
  },
  jamBadgeText: {
    color: '#FEE2E2',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.3,
  },
});

export default memo(QuantumMap);
