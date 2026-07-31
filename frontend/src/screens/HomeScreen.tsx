import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import QuantumMap from '../components/Map/QuantumMap';
import { BASE_URL } from '../services/backend';
import { getNetworkRoutes } from '../services/osrm';
import { useSimulationController } from '../hooks/useSimulationController';
import { useSimulationStore } from '../store/simulationStore';
import { DEFAULT_REGION } from '../constants/mapConstants';
import type { Coordinate } from '../types/navigation';
import type { OptimizationMode, Vehicle } from '../types/simulation';
import type { RoadCondition } from '../types/simulation';

type RouteLane = {
  id: string;
  coordinates: Coordinate[];
  color: string;
};

type BackendQuantumRouteResponse = {
  routeId: string;
  etaSeconds: number;
  coordinates: Coordinate[];
  cpp: {
    distance_meters?: number;
    travel_time_seconds?: number;
  };
  ml: {
    congestion_score?: number;
    average_speed_kph?: number;
    estimated_delay_minutes?: number;
  };
  quantum: {
    backend: string;
    score: number;
  };
  pipeline?: {
    cpp: 'ok' | 'error';
    ml: 'ok' | 'error';
    quantum: 'ok' | 'error';
    timingMs?: {
      cpp?: number;
      ml?: number;
      quantum?: number;
      total?: number;
    };
  };
};

type CompareResult = {
  classicalSeconds: number;
  selectedModeSeconds: number;
  improvementPercent: number;
  routeCount: number;
};

type BackendComparisonResponse = {
  comparison?: {
    results?: Array<{
      mode: OptimizationMode;
      metrics?: {
        total_travel_time_seconds?: number;
      };
    }>;
  };
};

type HealthResponse = {
  status?: string;
  service?: string;
};

function parseLatLng(raw: string): Coordinate | null {
  const match = raw.trim().match(/^\s*(-?\d+(?:\.\d+)?)\s*[,\s]\s*(-?\d+(?:\.\d+)?)\s*$/);
  if (!match) return null;

  const latitude = Number(match[1]);
  const longitude = Number(match[2]);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
  if (Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return null;

  return { latitude, longitude };
}

function isCoordinate(value: Coordinate | null | undefined): value is Coordinate {
  return !!value && Number.isFinite(value.latitude) && Number.isFinite(value.longitude);
}

function sanitizeCoordinates(points: Array<Coordinate | null | undefined> | undefined): Coordinate[] {
  return Array.isArray(points) ? points.filter(isCoordinate) : [];
}

function modeRatios(mode: OptimizationMode) {
  if (mode === 'classical') return [1, 0, 0, 0, 0];
  if (mode === 'quantum') return [0.3, 0.24, 0.2, 0.16, 0.1];
  return [0.42, 0.28, 0.17, 0.09, 0.04];
}

function vehicleAllocation(routeCount: number, vehicleCount: number, mode: OptimizationMode) {
  const ratios = modeRatios(mode).slice(0, routeCount);
  const totalRatio = ratios.reduce((acc, value) => acc + value, 0) || 1;
  const normalized = ratios.map((value) => value / totalRatio);

  const allocations = normalized.map((ratio) => Math.floor(ratio * vehicleCount));
  let allocated = allocations.reduce((acc, value) => acc + value, 0);
  let cursor = 0;
  while (allocated < vehicleCount && routeCount > 0) {
    allocations[cursor % routeCount] += 1;
    allocated += 1;
    cursor += 1;
  }

  return allocations;
}

function buildLiveVehicles(routes: RouteLane[], mode: OptimizationMode, vehicleCount: number): Vehicle[] {
  const validRoutes = routes
    .map((route) => ({
      ...route,
      coordinates: sanitizeCoordinates(route.coordinates),
    }))
    .filter((route) => route.coordinates.length >= 2);
  if (!validRoutes.length) return [];

  const allocations = vehicleAllocation(validRoutes.length, vehicleCount, mode);
  const vehicles: Vehicle[] = [];

  validRoutes.forEach((route, routeIndex) => {
    const assignCount = allocations[routeIndex] ?? 0;
    for (let localIndex = 0; localIndex < assignCount; localIndex += 1) {
      const ratio = assignCount <= 1 ? 0 : localIndex / (assignCount - 1);
      const pointIndex = Math.min(route.coordinates.length - 1, Math.floor(ratio * (route.coordinates.length - 1)));
      const start = route.coordinates[pointIndex];
      const globalIndex = vehicles.length;

      vehicles.push({
        id: `live-vehicle-${globalIndex + 1}`,
        vehicleType:
          globalIndex % 7 === 0 ? 'bus' : globalIndex % 5 === 0 ? 'truck' : globalIndex % 3 === 0 ? 'taxi' : 'car',
        priority: globalIndex % 9 === 0 ? 'high' : 'standard',
        latitude: start.latitude,
        longitude: start.longitude,
        destination: route.coordinates[route.coordinates.length - 1],
        currentSpeedKph: 22 + (globalIndex % 7) * 4,
        currentRoadId: `road-live-${routeIndex + 1}`,
        assignedRouteId: route.id,
        optimizationMode: mode,
        heading: 0,
        routeProgress: ratio,
        status: 'moving',
        color: route.color,
        routePolyline: route.coordinates,
      });
    }
  });

  return vehicles;
}

function buildRoadStatsFromRoutes(routeCoordinateSets: Coordinate[][], mode: OptimizationMode, vehicleCount: number) {
  const uniqueSegments = new Map<string, { start: Coordinate; end: Coordinate; routeIndex: number; segmentIndex: number }>();

  routeCoordinateSets.forEach((rawCoordinates, routeIndex) => {
    const coordinates = sanitizeCoordinates(rawCoordinates);
    if (coordinates.length < 2) return;
    for (let segmentIndex = 0; segmentIndex < coordinates.length - 1; segmentIndex += 1) {
      const start = coordinates[segmentIndex];
      const end = coordinates[segmentIndex + 1];
      if (!isCoordinate(start) || !isCoordinate(end)) continue;

      const forward = `${start.latitude.toFixed(6)},${start.longitude.toFixed(6)}->${end.latitude.toFixed(6)},${end.longitude.toFixed(6)}`;
      const reverse = `${end.latitude.toFixed(6)},${end.longitude.toFixed(6)}->${start.latitude.toFixed(6)},${start.longitude.toFixed(6)}`;
      const key = forward < reverse ? forward : reverse;

      if (!uniqueSegments.has(key)) {
        uniqueSegments.set(key, { start, end, routeIndex, segmentIndex });
      }
    }
  });

  const routeCount = routeCoordinateSets.filter((set) => set.length >= 2).length;
  const allocations = vehicleAllocation(Math.max(routeCount, 1), vehicleCount, mode);
  const maxAlloc = Math.max(...allocations, 1);

  return Array.from(uniqueSegments.values()).map((segment, index) => {
    const routeVehicles = allocations[Math.min(segment.routeIndex, allocations.length - 1)] ?? allocations[0] ?? vehicleCount;
    const loadFactor = routeVehicles / maxAlloc;
    const modeFactor = mode === 'classical' ? 1.15 : mode === 'quantum' ? 0.82 : 0.9;
    const routeWeight = 0.22 + loadFactor * 0.42;
    const congestion = Math.min(0.95, routeWeight * modeFactor + (segment.segmentIndex % 6) * 0.04);
    const condition: RoadCondition =
      congestion > 0.75 ? 'red' : congestion > 0.55 ? 'orange' : congestion > 0.35 ? 'yellow' : 'green';

    return {
      roadId: `real-road-${index + 1}`,
      currentVehicles: Math.round(3 + congestion * 16),
      maximumCapacity: 28,
      averageSpeedKph: Math.max(10, 46 - congestion * 24),
      travelTimeMinutes: 2 + congestion * 4.2,
      congestionPercentage: congestion,
      co2EstimateKg: 0.14 + congestion * 0.28,
      roadUtilization: Math.min(99, (congestion / 0.9) * 100),
      condition,
      coordinates: [segment.start, segment.end],
    };
  });
}

function mapModeForDisplay(mode: OptimizationMode) {
  if (mode === 'classical') return 'Classical';
  if (mode === 'quantum') return 'Quantum';
  return 'Hybrid';
}

export default function HomeScreen() {
  const [activeTab, setActiveTab] = useState<'simulation' | 'map'>('simulation');
  const [selectedMode, setSelectedMode] = useState<OptimizationMode>('hybrid');
  const [vehicleCount, setVehicleCount] = useState<10 | 20>(20);
  const [sourceText, setSourceText] = useState('13.0815,80.2745');
  const [destinationText, setDestinationText] = useState('13.0908,80.2862');
  const [statusLabel, setStatusLabel] = useState('Ready for city-scale simulation');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [compareResult, setCompareResult] = useState<CompareResult | null>(null);
  const [backendLabel, setBackendLabel] = useState('not-run');
  const [isRunning, setIsRunning] = useState(false);
  const [mapSelectionMode, setMapSelectionMode] = useState<'source' | 'destination' | null>(null);

  const traffic = useSimulationStore((state) => state.traffic);
  const roads = useSimulationStore((state) => state.roads);
  const routes = useSimulationStore((state) => state.routes);
  const selectedRouteId = useSimulationStore((state) => state.selectedRouteId);
  const setVehicles = useSimulationStore((state) => state.setVehicles);
  const setRoads = useSimulationStore((state) => state.setRoads);
  const setRoutes = useSimulationStore((state) => state.setRoutes);
  const patchTraffic = useSimulationStore((state) => state.patchTraffic);
  const setOptimizationMode = useSimulationStore((state) => state.setOptimizationMode);
  const setSelectedRouteId = useSimulationStore((state) => state.setSelectedRouteId);
  const setSimulationState = useSimulationStore((state) => state.setSimulationState);
  const reset = useSimulationStore((state) => state.reset);
  const { isLoadingRoutes } = useSimulationController();

  const selectedRoute = useMemo(
    () => routes.find((route) => route.id === selectedRouteId) ?? routes[0] ?? null,
    [routes, selectedRouteId]
  );

  const jamSegments = useMemo(
    () => roads.filter((road) => road.congestionPercentage >= 0.72).length,
    [roads]
  );

  const handleLocationSelected = (coordinate: Coordinate, mode: 'source' | 'destination' | null) => {
    if (mode === 'source') {
      setSourceText(`${coordinate.latitude.toFixed(4)},${coordinate.longitude.toFixed(4)}`);
      setMapSelectionMode(null);
    } else if (mode === 'destination') {
      setDestinationText(`${coordinate.latitude.toFixed(4)},${coordinate.longitude.toFixed(4)}`);
      setMapSelectionMode(null);
    }
  };

  async function checkBackendHealth() {
    try {
      const response = await fetch(`${BASE_URL}/api/health/`);
      if (!response.ok) {
        setBackendLabel('not-run');
        return;
      }

      const payload = (await response.json()) as HealthResponse;
      const isHealthy = payload?.status === 'ok' || payload?.status === 'degraded';
      setBackendLabel(isHealthy ? 'running' : 'not-run');
    } catch {
      setBackendLabel('not-run');
    }
  }

  async function runBackend(
    origin: Coordinate,
    destination: Coordinate,
    mode: OptimizationMode
  ): Promise<BackendQuantumRouteResponse> {
    const response = await fetch(`${BASE_URL}/api/quantum-route/`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        origin,
        destination,
        mode,
        profile: 'driving',
        originLabel: 'Source',
        destinationLabel: 'Destination',
      }),
    });

    if (!response.ok) {
      throw new Error(`Backend request failed: ${response.status}`);
    }

    return (await response.json()) as BackendQuantumRouteResponse;
  }

  async function runSimulation(mode: OptimizationMode) {
    setErrorMessage(null);
    setCompareResult(null);

    const origin = parseLatLng(sourceText);
    const destination = parseLatLng(destinationText);
    if (!origin || !destination) {
      setErrorMessage('Use lat,lng format for both source and destination.');
      return;
    }

    setStatusLabel('Running backend + route engine + OSRM...');

    try {
      await checkBackendHealth();
      const [osrmRoutes, backend] = await Promise.all([
        getNetworkRoutes(origin, destination, 'driving', 5),
        runBackend(origin, destination, mode),
      ]);

      const frontendRouteId = backend.routeId;
      const palette = ['#3B82F6', '#A855F7', '#14B8A6', '#F97316', '#22C55E'];
      const mappedRoutes = osrmRoutes
        .map((route, index) => ({
          id: `${frontendRouteId}-${index}`,
          profile: route.profile ?? 'driving',
          label: index === 0 ? 'Primary Route' : `Alternative Route ${index}`,
          distanceMeters: route.summary.distanceMeters,
          durationSeconds: route.summary.durationSeconds,
          roadType: route.roadType ?? 'driving',
          coordinates: sanitizeCoordinates(route.coordinates),
          color: palette[index % palette.length],
        }))
        .filter((route) => route.coordinates.length >= 2);

      const backendCoordinates = sanitizeCoordinates(backend.coordinates);
      if (!mappedRoutes.length && backendCoordinates.length >= 2) {
        mappedRoutes.push({
          id: `${frontendRouteId}-0`,
          profile: 'driving',
          label: 'Primary Route',
          distanceMeters: backend.cpp.distance_meters ?? 0,
          durationSeconds: backend.etaSeconds ?? 0,
          roadType: 'driving',
          coordinates: backendCoordinates,
          color: palette[0],
        });
      }

      if (!mappedRoutes.length) {
        throw new Error('Route data is missing coordinates from both OSRM and backend.');
      }

      const routeCoordinateSets = mappedRoutes.map((route) => route.coordinates);
      const lanes: RouteLane[] = mappedRoutes.map((route) => ({
        id: route.id,
        coordinates: route.coordinates,
        color: route.color,
      }));
      const nextVehicles = buildLiveVehicles(lanes, mode, vehicleCount);
      const nextRoads = buildRoadStatsFromRoutes(routeCoordinateSets, mode, vehicleCount);
      const avgCongestion =
        nextRoads.length > 0
          ? nextRoads.reduce((acc, road) => acc + road.congestionPercentage, 0) / nextRoads.length
          : backend.ml.congestion_score ?? 0.4;
      const avgSpeed =
        nextRoads.length > 0
          ? nextRoads.reduce((acc, road) => acc + road.averageSpeedKph, 0) / nextRoads.length
          : backend.ml.average_speed_kph ?? 30;

      setRoutes(mappedRoutes);
      setSelectedRouteId(mappedRoutes[0]?.id ?? null);
      setVehicles(nextVehicles);
      setRoads(nextRoads);
      setOptimizationMode(mode);
      setSimulationState('running');
      patchTraffic({
        activeVehicles: vehicleCount,
        averageSpeedKph: Number(avgSpeed.toFixed(1)),
        averageTravelTimeMinutes: Math.round((backend.etaSeconds ?? 0) / 60),
        totalCongestion: Number(avgCongestion.toFixed(3)),
        roadUtilizationPercent: Math.min(98, 50 + avgCongestion * 38),
        carbonEmissionsKg: Math.max(1, (backend.cpp.distance_meters ?? 1000) / 1000 * 0.25),
        optimizationMode: mode,
        systemStatus: 'running',
      });

      const qualityTag = mode === 'classical' ? 'baseline' : mode === 'quantum' ? 'quantum-assisted' : 'hybrid-assisted';
      setBackendLabel(`${backend.quantum.backend} (${qualityTag})`);
      const pipelineText = backend.pipeline
        ? `CPP:${backend.pipeline.cpp} ML:${backend.pipeline.ml} Quantum:${backend.pipeline.quantum}`
        : 'CPP/ML/Quantum pipeline status unavailable';
      const totalMs = backend.pipeline?.timingMs?.total;
      setStatusLabel(
        `Full pipeline done (${pipelineText}) on ${mappedRoutes.length} routes and ${vehicleCount} vehicles${totalMs ? ` in ${Math.round(totalMs)}ms` : ''}.`
      );
      setIsRunning(true);
      setActiveTab('map');
    } catch (error) {
      void checkBackendHealth();
      setStatusLabel('Ready for city-scale simulation');
      setIsRunning(false);
      setErrorMessage(error instanceof Error ? error.message : 'Simulation failed');
    }
  }

  async function compareWithClassical() {
    setErrorMessage(null);

    const origin = parseLatLng(sourceText);
    const destination = parseLatLng(destinationText);
    if (!origin || !destination) {
      setErrorMessage('Use lat,lng format for both source and destination.');
      return;
    }

    setStatusLabel('Running backend comparison across classical, quantum, and hybrid...');

    try {
      const [osrmRoutes, selected, comparisonRaw] = await Promise.all([
        getNetworkRoutes(origin, destination, 'driving', 5),
        runBackend(origin, destination, selectedMode),
        fetch(`${BASE_URL}/api/comparison/`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            origin,
            destination,
            num_vehicles: vehicleCount,
          }),
        }),
      ]);

      if (!comparisonRaw.ok) {
        throw new Error(`Comparison request failed: ${comparisonRaw.status}`);
      }

      const comparison = (await comparisonRaw.json()) as BackendComparisonResponse;
      const results = comparison.comparison?.results ?? [];

      const classicalEta = results.find((result) => result.mode === 'classical')?.metrics?.total_travel_time_seconds;
      if (!classicalEta || !Number.isFinite(classicalEta)) {
        throw new Error('Comparison API did not return classical travel time.');
      }

      const selectedRaw = selected.etaSeconds ?? classicalEta;
      const classicalRaw = classicalEta;
      const improvement = ((classicalRaw - selectedRaw) / Math.max(classicalRaw, 1)) * 100;

      setCompareResult({
        classicalSeconds: classicalRaw,
        selectedModeSeconds: selectedRaw,
        improvementPercent: improvement,
        routeCount: osrmRoutes.length,
      });

      const verdict = improvement >= 0 ? 'beats' : 'trails';
      setStatusLabel(
        `${mapModeForDisplay(selectedMode)} ${verdict} Classical by ${Math.abs(improvement).toFixed(1)}% across ${osrmRoutes.length} real routes.`
      );
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Comparison failed');
      setStatusLabel('Ready for city-scale simulation');
    }
  }

  useEffect(() => {
    if (!isRunning) return;

    let animationFrameId: number | null = null;
    let lastUpdateTime = Date.now();
    const TARGET_FPS = 30; // Update vehicle positions 30 times per second
    const FRAME_TIME_MS = 1000 / TARGET_FPS;

    const animate = () => {
      const now = Date.now();
      const deltaTime = now - lastUpdateTime;

      if (deltaTime >= FRAME_TIME_MS) {
        const deltaSeconds = deltaTime / 1000;
        useSimulationStore.getState().updateVehiclePositions(deltaSeconds);
        lastUpdateTime = now;
      }

      animationFrameId = requestAnimationFrame(animate);
    };

    animationFrameId = requestAnimationFrame(animate);

    return () => {
      if (animationFrameId !== null) {
        cancelAnimationFrame(animationFrameId);
      }
    };
  }, [isRunning]);

  useEffect(() => {
    void checkBackendHealth();

    const timer = setInterval(() => {
      void checkBackendHealth();
    }, 10000);

    return () => clearInterval(timer);
  }, []);

  return (
    <View style={styles.container}>
      <View style={styles.glow} />

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.header}>
          <Text style={styles.kicker}>Wave - City-Scale Traffic Flow Optimisation</Text>
          <Text style={styles.title}>Quantum-assisted route assignment on real city map data</Text>
          <Text style={styles.subtitle}>20-car or 10-car live run, 23 intersections, classical vs hybrid/quantum comparison.</Text>
          <Text style={styles.subtitle}>{isLoadingRoutes ? 'Loading backend route data...' : 'Backend route data loaded.'}</Text>
        </View>

        <View style={styles.tabBar}>
          <Pressable
            accessibilityRole="button"
            onPress={() => setActiveTab('simulation')}
            style={[styles.tabButton, activeTab === 'simulation' && styles.tabButtonActive]}
          >
            <Text style={[styles.tabText, activeTab === 'simulation' && styles.tabTextActive]}>Simulation</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => setActiveTab('map')}
            style={[styles.tabButton, activeTab === 'map' && styles.tabButtonActive]}
          >
            <Text style={[styles.tabText, activeTab === 'map' && styles.tabTextActive]}>Google Map</Text>
          </Pressable>
        </View>

        {activeTab === 'simulation' ? (
          <View style={styles.simulationPane}>
          <View style={styles.card}>
            <View style={styles.cardRow}>
              <View style={styles.metricBlock}>
                <Text style={styles.metricLabel}>Mode</Text>
                <Text style={styles.metricValue}>{mapModeForDisplay(selectedMode)}</Text>
              </View>
              <View style={styles.metricBlock}>
                <Text style={styles.metricLabel}>Vehicles</Text>
                <Text style={styles.metricValue}>{vehicleCount}</Text>
              </View>
              <View style={styles.metricBlock}>
                <Text style={styles.metricLabel}>Intersections</Text>
                <Text style={styles.metricValue}>23</Text>
              </View>
            </View>
          </View>

          <View style={styles.routeSummaryCard}>
            <Text style={styles.routeSummaryLabel}>Source (lat,lng)</Text>
            <TextInput
              value={sourceText}
              onChangeText={setSourceText}
              autoCapitalize="none"
              autoCorrect={false}
              style={styles.input}
              placeholder="13.0815,80.2745"
              placeholderTextColor="#94A3B8"
            />

            <Text style={[styles.routeSummaryLabel, styles.inputLabel]}>Destination (lat,lng)</Text>
            <TextInput
              value={destinationText}
              onChangeText={setDestinationText}
              autoCapitalize="none"
              autoCorrect={false}
              style={styles.input}
              placeholder="13.0908,80.2862"
              placeholderTextColor="#94A3B8"
            />

            <View style={styles.locationButtonsRow}>
              <Pressable
                style={[
                  styles.locationButton,
                  mapSelectionMode === 'source' && styles.locationButtonActive,
                ]}
                onPress={() => {
                  const nextMode = mapSelectionMode === 'source' ? null : 'source';
                  setMapSelectionMode(nextMode);
                  if (nextMode) setActiveTab('map');
                }}
              >
                <Text
                  style={[
                    styles.locationButtonText,
                    mapSelectionMode === 'source' && styles.locationButtonTextActive,
                  ]}
                >
                  📍 {mapSelectionMode === 'source' ? 'Tap map for Source' : 'Pick Source'}
                </Text>
              </Pressable>

              <Pressable
                style={[
                  styles.locationButton,
                  mapSelectionMode === 'destination' && styles.locationButtonActive,
                ]}
                onPress={() => {
                  const nextMode = mapSelectionMode === 'destination' ? null : 'destination';
                  setMapSelectionMode(nextMode);
                  if (nextMode) setActiveTab('map');
                }}
              >
                <Text
                  style={[
                    styles.locationButtonText,
                    mapSelectionMode === 'destination' && styles.locationButtonTextActive,
                  ]}
                >
                  📌 {mapSelectionMode === 'destination' ? 'Tap map for Dest' : 'Pick Destination'}
                </Text>
              </Pressable>
            </View>

            <View style={styles.modeRow}>
              {(['classical', 'hybrid', 'quantum'] as OptimizationMode[]).map((mode) => (
                <Pressable
                  key={mode}
                  style={[styles.smallChip, selectedMode === mode && styles.smallChipActive]}
                  onPress={() => setSelectedMode(mode)}
                >
                  <Text style={[styles.smallChipText, selectedMode === mode && styles.smallChipTextActive]}>
                    {mapModeForDisplay(mode)}
                  </Text>
                </Pressable>
              ))}
            </View>

            <View style={styles.modeRow}>
              <Pressable
                style={[styles.smallChip, vehicleCount === 10 && styles.smallChipActive]}
                onPress={() => setVehicleCount(10)}
              >
                <Text style={[styles.smallChipText, vehicleCount === 10 && styles.smallChipTextActive]}>10 vehicles</Text>
              </Pressable>
              <Pressable
                style={[styles.smallChip, vehicleCount === 20 && styles.smallChipActive]}
                onPress={() => setVehicleCount(20)}
              >
                <Text style={[styles.smallChipText, vehicleCount === 20 && styles.smallChipTextActive]}>20 vehicles</Text>
              </Pressable>
            </View>

            <Text style={styles.routeSummaryMeta}>
              {selectedRoute
                ? `${selectedRoute.label}: ${(selectedRoute.distanceMeters / 1000).toFixed(1)} km • ${Math.round(selectedRoute.durationSeconds / 60)} min`
                : 'Run simulation to fetch multi-route alternatives and initialise intersections.'}
            </Text>
          </View>

          <View style={styles.actions}>
            <Pressable style={styles.primaryAction} onPress={() => void runSimulation(selectedMode)}>
              <Text style={styles.primaryText}>Run Full Pipeline ({mapModeForDisplay(selectedMode)})</Text>
            </Pressable>
            <Pressable style={styles.secondaryAction} onPress={() => void compareWithClassical()}>
              <Text style={styles.secondaryText}>Compare</Text>
            </Pressable>
          </View>

          <Pressable
            style={styles.ghostAction}
            onPress={() => {
              reset();
              setIsRunning(false);
              setStatusLabel('Ready for city-scale simulation');
              setErrorMessage(null);
              setCompareResult(null);
            }}
          >
            <Text style={styles.ghostText}>Reset</Text>
          </Pressable>

          <Text style={styles.statusLine}>{statusLabel}</Text>
          <Text style={styles.backendLine}>Backend: {backendLabel}</Text>
          {compareResult ? (
            <Text style={styles.compareLine}>
              Classical {Math.round(compareResult.classicalSeconds)}s vs {mapModeForDisplay(selectedMode)}{' '}
              {Math.round(compareResult.selectedModeSeconds)}s ({compareResult.improvementPercent.toFixed(1)}% better) across {compareResult.routeCount} routes
            </Text>
          ) : null}
          {errorMessage ? <Text style={styles.errorLine}>{errorMessage}</Text> : null}
          </View>
        ) : (
          <View style={styles.mapPanel}>
            <QuantumMap
              region={DEFAULT_REGION}
              intersectionCount={23}
              selectionMode={mapSelectionMode}
              onLocationSelected={handleLocationSelected}
              sourceLocation={
                mapSelectionMode || sourceText ? parseLatLng(sourceText) : null
              }
              destinationLocation={
                mapSelectionMode || destinationText ? parseLatLng(destinationText) : null
              }
            />
            <View style={styles.mapPickerRow}>
              <Pressable
                style={[
                  styles.mapPickerButton,
                  mapSelectionMode === 'source' && styles.mapPickerButtonActive,
                ]}
                onPress={() =>
                  setMapSelectionMode(mapSelectionMode === 'source' ? null : 'source')
                }
              >
                <Text
                  style={[
                    styles.mapPickerText,
                    mapSelectionMode === 'source' && styles.mapPickerTextActive,
                  ]}
                >
                  Pick Source
                </Text>
              </Pressable>
              <Pressable
                style={[
                  styles.mapPickerButton,
                  mapSelectionMode === 'destination' && styles.mapPickerButtonActive,
                ]}
                onPress={() =>
                  setMapSelectionMode(mapSelectionMode === 'destination' ? null : 'destination')
                }
              >
                <Text
                  style={[
                    styles.mapPickerText,
                    mapSelectionMode === 'destination' && styles.mapPickerTextActive,
                  ]}
                >
                  Pick Destination
                </Text>
              </Pressable>
            </View>
            <View style={styles.mapOverlay} pointerEvents="none">
              <Text style={styles.mapTitle}>Live Map</Text>
              <Text style={styles.mapText}>
                {mapSelectionMode
                  ? `📍 Tap on map to set ${mapSelectionMode} location`
                  : `23 intersections: first 12 are source-flow nodes, last 12 are destination-flow nodes, plus a midpoint anchor. Active jam segments: ${jamSegments}.`}
              </Text>
            </View>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#020617',
    paddingHorizontal: 20,
    paddingTop: 56,
    paddingBottom: 20,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 24,
  },
  glow: {
    position: 'absolute',
    top: -120,
    right: -120,
    width: 260,
    height: 260,
    borderRadius: 260,
    backgroundColor: 'rgba(29, 78, 216, 0.22)',
  },
  header: {
    marginBottom: 14,
  },
  kicker: {
    color: '#60A5FA',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.1,
    textTransform: 'uppercase',
    marginBottom: 8,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 24,
    lineHeight: 30,
    fontWeight: '900',
  },
  subtitle: {
    marginTop: 8,
    color: '#CBD5E1',
    fontSize: 12,
    lineHeight: 18,
    maxWidth: 360,
  },
  tabBar: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 12,
    backgroundColor: 'rgba(15, 23, 42, 0.9)',
    borderRadius: 20,
    padding: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  tabButton: {
    flex: 1,
    borderRadius: 14,
    paddingVertical: 10,
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
  tabButtonActive: {
    backgroundColor: '#1D4ED8',
  },
  tabText: {
    color: '#CBD5E1',
    fontSize: 13,
    fontWeight: '800',
  },
  tabTextActive: {
    color: '#FFFFFF',
  },
  simulationPane: {
    gap: 10,
  },
  card: {
    backgroundColor: 'rgba(15, 23, 42, 0.9)',
    borderRadius: 20,
    padding: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  cardRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  metricBlock: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 23, 0.9)',
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  metricLabel: {
    color: '#94A3B8',
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
    marginBottom: 6,
  },
  metricValue: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  routeSummaryCard: {
    backgroundColor: 'rgba(15, 23, 42, 0.9)',
    borderRadius: 20,
    padding: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  routeSummaryLabel: {
    color: '#94A3B8',
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  inputLabel: {
    marginTop: 8,
  },
  input: {
    marginTop: 6,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    backgroundColor: 'rgba(2, 6, 23, 0.9)',
    color: '#FFFFFF',
    fontSize: 14,
  },
  routeSummaryMeta: {
    marginTop: 9,
    color: '#C7D2FE',
    fontSize: 12,
    lineHeight: 17,
  },
  modeRow: {
    marginTop: 8,
    flexDirection: 'row',
    gap: 8,
  },
  smallChip: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    paddingHorizontal: 10,
    paddingVertical: 7,
    backgroundColor: 'rgba(2, 6, 23, 0.6)',
  },
  smallChipActive: {
    backgroundColor: '#1D4ED8',
    borderColor: '#1D4ED8',
  },
  smallChipText: {
    color: '#CBD5E1',
    fontSize: 11,
    fontWeight: '700',
  },
  smallChipTextActive: {
    color: '#FFFFFF',
  },
  locationButtonsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 10,
    marginBottom: 12,
  },
  locationButton: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    backgroundColor: 'rgba(15, 23, 42, 0.9)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  locationButtonActive: {
    backgroundColor: '#22C55E',
    borderColor: '#22C55E',
  },
  locationButtonText: {
    color: '#CBD5E1',
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
  },
  locationButtonTextActive: {
    color: '#FFFFFF',
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
  },
  primaryAction: {
    flex: 1,
    backgroundColor: '#2563EB',
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: 'center',
  },
  primaryText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  secondaryAction: {
    width: 112,
    backgroundColor: 'rgba(15, 23, 42, 0.9)',
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  secondaryText: {
    color: '#E2E8F0',
    fontSize: 13,
    fontWeight: '700',
  },
  ghostAction: {
    alignSelf: 'center',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  ghostText: {
    color: '#CBD5E1',
    fontSize: 12,
    fontWeight: '700',
  },
  statusLine: {
    color: '#AFC1EA',
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
  },
  backendLine: {
    color: '#7DD3FC',
    fontSize: 11,
    fontWeight: '700',
    textAlign: 'center',
  },
  compareLine: {
    color: '#86EFAC',
    fontSize: 11,
    fontWeight: '700',
    textAlign: 'center',
    lineHeight: 16,
  },
  errorLine: {
    color: '#FCA5A5',
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
  },
  mapPanel: {
    borderRadius: 22,
    backgroundColor: '#071122',
    borderWidth: 1,
    borderColor: 'rgba(96, 165, 250, 0.18)',
    overflow: 'hidden',
    minHeight: 560,
  },
  mapPickerRow: {
    position: 'absolute',
    top: 10,
    left: 10,
    right: 10,
    flexDirection: 'row',
    gap: 8,
    zIndex: 5,
  },
  mapPickerButton: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 9,
    backgroundColor: 'rgba(2, 6, 23, 0.82)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
  },
  mapPickerButtonActive: {
    backgroundColor: '#2563EB',
    borderColor: '#93C5FD',
  },
  mapPickerText: {
    color: '#E2E8F0',
    fontSize: 11,
    fontWeight: '800',
  },
  mapPickerTextActive: {
    color: '#FFFFFF',
  },
  mapOverlay: {
    position: 'absolute',
    left: 10,
    right: 10,
    bottom: 10,
    padding: 12,
    borderRadius: 16,
    backgroundColor: 'rgba(2, 6, 23, 0.75)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  mapTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '900',
    textAlign: 'center',
  },
  mapText: {
    marginTop: 6,
    color: '#C7D2FE',
    fontSize: 11,
    lineHeight: 16,
    textAlign: 'center',
  },
});
