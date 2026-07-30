'use client';

import { useMemo } from 'react';
import { CircleMarker, LayersControl, MapContainer, TileLayer, Tooltip, ZoomControl } from 'react-leaflet';
import type { District, IntersectionPoint } from '@/lib/types';
import 'leaflet/dist/leaflet.css';

type HeatMode =
  | 'Traffic Density'
  | 'Waiting Time'
  | 'Fuel Consumption'
  | 'CO2'
  | 'Average Speed'
  | 'Signal Utilization'
  | 'Emergency Response Time'
  | 'QUBO Complexity'
  | 'Optimization Frequency';

function colorForSignal(state: IntersectionPoint['signalState']) {
  if (state === 'green') return '#26df73';
  if (state === 'yellow') return '#ffd04a';
  if (state === 'red') return '#ff6a6a';
  return '#8b0000';
}

function colorForHeat(point: IntersectionPoint, mode: HeatMode) {
  switch (mode) {
    case 'Traffic Density':
      return point.density > 0.8 ? '#9b0015' : point.density > 0.6 ? '#ef4444' : point.density > 0.4 ? '#f59e0b' : '#10b981';
    case 'Waiting Time':
      return point.queueLength > 45 ? '#9b0015' : point.queueLength > 30 ? '#ef4444' : point.queueLength > 15 ? '#f59e0b' : '#22c55e';
    case 'Fuel Consumption':
    case 'CO2':
      return point.density > 0.75 ? '#ef4444' : point.density > 0.5 ? '#f59e0b' : '#22c55e';
    case 'Average Speed':
      return point.averageSpeedKph < 16 ? '#ef4444' : point.averageSpeedKph < 24 ? '#f59e0b' : '#22c55e';
    case 'Signal Utilization':
      return point.density > 0.7 ? '#ef4444' : '#38bdf8';
    case 'Emergency Response Time':
      return point.emergencyVehiclePresent ? '#f97316' : '#22c55e';
    case 'QUBO Complexity':
      return point.quboDensity > 0.7 ? '#9333ea' : point.quboDensity > 0.5 ? '#3b82f6' : '#22c55e';
    case 'Optimization Frequency':
      return point.optimizationTimeMs > 140 ? '#ef4444' : '#38bdf8';
    default:
      return '#38bdf8';
  }
}

export function LiveCityMap({
  points,
  district,
  heatMode,
  onSelect
}: {
  points: IntersectionPoint[];
  district: District;
  heatMode: HeatMode;
  onSelect: (point: IntersectionPoint) => void;
}) {
  const visible = useMemo(
    () => (district === 'Entire Chennai' ? points : points.filter((point) => point.district === district)),
    [district, points]
  );

  return (
    <MapContainer
      center={[13.067439, 80.237617]}
      zoom={11}
      zoomControl={false}
      className="h-full w-full rounded-2xl"
      preferCanvas
    >
      <ZoomControl position="topright" />
      <LayersControl position="topright">
        <LayersControl.BaseLayer checked name="Dark City">
          <TileLayer
            attribution='&copy; OpenStreetMap contributors'
            url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
          />
        </LayersControl.BaseLayer>
        <LayersControl.BaseLayer name="Terrain">
          <TileLayer
            attribution='&copy; OpenStreetMap contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
        </LayersControl.BaseLayer>
      </LayersControl>
      {visible.map((point) => {
        const color = colorForHeat(point, heatMode);
        const signalColor = colorForSignal(point.signalState);
        const pulseRadius = point.emergencyVehiclePresent ? 18 : 12;

        return (
          <CircleMarker
            key={point.id}
            center={[point.lat, point.lng]}
            radius={pulseRadius}
            pathOptions={{
              color,
              fillColor: signalColor,
              fillOpacity: 0.85,
              weight: 2,
              opacity: 0.9
            }}
            eventHandlers={{ click: () => onSelect(point) }}
          >
            <Tooltip direction="top" offset={[0, -4]} opacity={0.97}>
              <div className="space-y-1 text-xs text-slate-950">
                <p className="font-bold text-slate-900">{point.name}</p>
                <p>Density: {(point.density * 100).toFixed(0)}%</p>
                <p>Avg Speed: {point.averageSpeedKph.toFixed(1)} km/h</p>
                <p>Queue: {point.queueLength} vehicles</p>
                <p>Solver: {point.solver}</p>
                <p>Phase: {point.currentPhase}</p>
                <p>Emergency: {point.emergencyVehiclePresent ? 'Yes' : 'No'}</p>
                <p>QUBO: {point.quboSize} | Density {point.quboDensity}</p>
                <p>Opt Time: {point.optimizationTimeMs} ms</p>
                <p>Confidence: {(point.confidenceScore * 100).toFixed(0)}%</p>
              </div>
            </Tooltip>
          </CircleMarker>
        );
      })}
    </MapContainer>
  );
}
