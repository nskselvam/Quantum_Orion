import { useEffect, useMemo, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchBackendRoutes, startBackendSimulation } from '../services/backend';
import { createSimulationWebSocket } from '../services/websocket';
import { useSimulationStore } from '../store/simulationStore';

export function useSimulationController() {
  const { optimizationMode, selectedRouteId, patchTraffic, setVehicles, setRoads, setRoutes, setSelectedRouteId, setSimulationState } = useSimulationStore();
  const socketRef = useRef<ReturnType<typeof createSimulationWebSocket> | null>(null);

  const routesQuery = useQuery({
    queryKey: ['backend-routes', optimizationMode, selectedRouteId],
    queryFn: async () => {
      const response = await fetchBackendRoutes({
        origin: { latitude: 13.0815, longitude: 80.2745 },
        destination: { latitude: 13.0908, longitude: 80.2862 },
        mode: optimizationMode,
        profile: 'driving',
      });
      return response;
    },
    staleTime: 30_000,
  });

  useEffect(() => {
    if (!routesQuery.data) return;

    const routes = routesQuery.data.routes.map((route, index) => ({
      id: `${routesQuery.data.routeId}-${index}`,
      profile: route.profile,
      label: index === 0 ? 'Primary Route' : `Alternative Route ${index}`,
      distanceMeters: route.distanceMeters,
      durationSeconds: route.durationSeconds,
      roadType: route.roadType,
      coordinates: route.coordinates,
      color: index === 0 ? '#3B82F6' : index === 1 ? '#A855F7' : '#14B8A6',
    }));
    setRoutes(routes);
    if (!selectedRouteId && routes[0]) {
      setSelectedRouteId(routes[0].id);
    }
  }, [routesQuery.data, selectedRouteId, setRoutes, setSelectedRouteId]);

  useEffect(() => {
    let active = true;

    void startBackendSimulation({
      origin: { latitude: 13.0815, longitude: 80.2745 },
      destination: { latitude: 13.0908, longitude: 80.2862 },
      mode: optimizationMode,
    }).then((snapshot) => {
      if (!active) return;
      setVehicles(snapshot.vehicles);
      setRoads(snapshot.roads);
      patchTraffic(snapshot.traffic);
      setSimulationState(snapshot.traffic.systemStatus);
    }).catch(() => {
      // Keep local state as fallback.
    });

    return () => {
      active = false;
    };
  }, [optimizationMode, patchTraffic, setRoads, setSimulationState, setVehicles]);

  useEffect(() => {
    socketRef.current = createSimulationWebSocket((message) => {
      if (message.type === 'vehicles') setVehicles(message.payload);
      if (message.type === 'roads') setRoads(message.payload);
      if (message.type === 'traffic') patchTraffic(message.payload);
      if (message.type === 'routes') setRoutes(message.payload);
      if (message.type === 'optimization') {
        useSimulationStore.getState().setOptimizationMode(message.payload.mode);
      }
      if (message.type === 'statistics') patchTraffic(message.payload);
    });

    return () => {
      socketRef.current?.close();
      socketRef.current = null;
    };
  }, [patchTraffic, setRoads, setRoutes, setVehicles]);

  return useMemo(
    () => ({
      isLoadingRoutes: routesQuery.isLoading,
    }),
    [routesQuery.isLoading]
  );
}
