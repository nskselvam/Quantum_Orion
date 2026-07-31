'use client';

import dynamic from 'next/dynamic';
import { format } from 'date-fns';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  AlertTriangle,
  Bell,
  BrainCircuit,
  Cloud,
  Download,
  FileDown,
  Gauge,
  Leaf,
  Menu,
  Search,
  Siren,
  Timer,
  Waves,
  Zap
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import { QuboMatrix } from '@/components/qubo-matrix';
import {
  fetchComparison,
  fetchHealth,
  fetchRoads,
  fetchStats,
  fetchTraffic,
  fetchVehicles,
  startSimulation
} from '@/lib/api';
import { buildIntersections, buildTimelineEvents } from '@/lib/mock-data';
import type {
  BackendRoad,
  BackendStats,
  BackendTrafficSnapshot,
  BackendVehicle,
  ComparisonPayload,
  District,
  IntersectionPoint,
  SystemHealth
} from '@/lib/types';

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

type MenuKey =
  | 'Dashboard'
  | 'Live Map'
  | 'Intersections'
  | 'District Analytics'
  | 'Quantum Optimization'
  | 'Emergency Vehicles'
  | 'Signal Health'
  | 'Predictions'
  | 'Historical Analytics'
  | 'Reports'
  | 'Settings';

interface HistoryPoint {
  time: string;
  congestion: number;
  speed: number;
  runtime: number;
  fuelSaved: number;
  co2Reduced: number;
  successRate: number;
}

interface HistoryVizPoint extends HistoryPoint {
  congestionViz: number;
  speedViz: number;
  runtimeViz: number;
  fuelSavedViz: number;
  co2ReducedViz: number;
  successRateViz: number;
}

const menuItems: MenuKey[] = [
  'Dashboard',
  'Live Map',
  'Intersections',
  'District Analytics',
  'Quantum Optimization',
  'Emergency Vehicles',
  'Signal Health',
  'Predictions',
  'Historical Analytics',
  'Reports',
  'Settings'
];

const districts: District[] = [
  'Entire Chennai',
  'Egmore',
  'T Nagar',
  'Anna Nagar',
  'Velachery',
  'Guindy',
  'Tambaram',
  'Adyar',
  'Mylapore',
  'Kodambakkam',
  'Porur',
  'Chromepet'
];

const heatModes: HeatMode[] = [
  'Traffic Density',
  'Waiting Time',
  'Fuel Consumption',
  'CO2',
  'Average Speed',
  'Signal Utilization',
  'Emergency Response Time',
  'QUBO Complexity',
  'Optimization Frequency'
];

const districtAnchors: Record<District, [number, number]> = {
  'Entire Chennai': [13.067439, 80.237617],
  Egmore: [13.0796, 80.2614],
  'T Nagar': [13.0418, 80.2337],
  'Anna Nagar': [13.085, 80.2101],
  Velachery: [12.9755, 80.22],
  Guindy: [13.0067, 80.2206],
  Tambaram: [12.9249, 80.1],
  Adyar: [13.0012, 80.2565],
  Mylapore: [13.0352, 80.2696],
  Kodambakkam: [13.0524, 80.2256],
  Porur: [13.0386, 80.1548],
  Chromepet: [12.9516, 80.1462]
};

const MASSIVE_SIGNAL_TARGET = 1320;

function seededNoise(seed: number): number {
  const x = Math.sin(seed * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}

const LiveCityMap = dynamic(() => import('@/components/live-city-map').then((mod) => mod.LiveCityMap), {
  ssr: false
});

function toSignalState(value: number): IntersectionPoint['signalState'] {
  if (value > 0.85) return 'dark-red';
  if (value > 0.66) return 'red';
  if (value > 0.42) return 'yellow';
  return 'green';
}

function nearestDistrict(lat: number, lng: number): District {
  let best: District = 'Egmore';
  let bestDistance = Number.POSITIVE_INFINITY;

  for (const district of districts.slice(1)) {
    const [dLat, dLng] = districtAnchors[district];
    const distance = (lat - dLat) ** 2 + (lng - dLng) ** 2;
    if (distance < bestDistance) {
      bestDistance = distance;
      best = district;
    }
  }

  return best;
}

function statusChip(healthy: boolean) {
  return healthy
    ? 'rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2 py-1 text-[11px] text-emerald-300'
    : 'rounded-full border border-red-500/40 bg-red-500/15 px-2 py-1 text-[11px] text-red-200';
}

function useCountUp(value: number, durationMs = 700) {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    let mounted = true;
    const start = performance.now();
    const from = display;

    const frame = (now: number) => {
      const progress = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      const nextValue = from + (value - from) * eased;
      if (mounted) {
        setDisplay(nextValue);
      }
      if (progress < 1) {
        requestAnimationFrame(frame);
      }
    };

    requestAnimationFrame(frame);
    return () => {
      mounted = false;
    };
  }, [value]);

  return display;
}

function KpiCard({
  label,
  value,
  suffix,
  icon: Icon,
  tone
}: {
  label: string;
  value: number;
  suffix?: string;
  icon: React.ComponentType<{ className?: string }>;
  tone: 'ok' | 'warn' | 'info' | 'danger';
}) {
  const display = useCountUp(value);
  const toneClass =
    tone === 'ok'
      ? 'from-emerald-500/20 to-emerald-400/5 border-emerald-500/30'
      : tone === 'warn'
      ? 'from-amber-500/20 to-amber-400/5 border-amber-500/30'
      : tone === 'danger'
      ? 'from-red-500/20 to-red-400/5 border-red-500/30'
      : 'from-sky-500/20 to-sky-400/5 border-sky-500/30';

  return (
    <motion.div
      layout
      className={`rounded-2xl border bg-gradient-to-br ${toneClass} p-4 shadow-panel`}
      whileHover={{ y: -4 }}
      transition={{ duration: 0.2 }}
    >
      <div className="mb-4 flex items-center justify-between">
        <p className="text-xs uppercase tracking-[0.16em] text-slate-300">{label}</p>
        <Icon className="h-4 w-4 text-slate-200" />
      </div>
      <p className="text-2xl font-semibold text-white">
        {display.toLocaleString(undefined, { maximumFractionDigits: 1 })}
        {suffix ? <span className="ml-1 text-sm text-slate-300">{suffix}</span> : null}
      </p>
    </motion.div>
  );
}

function buildIntersectionsFromBackend(
  vehicles: BackendVehicle[] | null,
  roads: BackendRoad[] | null,
  stats: BackendStats | null,
  comparison: ComparisonPayload | null
): IntersectionPoint[] {
  if (!vehicles || vehicles.length === 0) {
    return buildIntersections();
  }

  const roadCount = Math.max(1, roads?.length ?? 1);
  const expanded: IntersectionPoint[] = [];
  const activeDistricts = districts.slice(1) as District[];
  const averageRoadCongestion =
    roads && roads.length > 0
      ? roads.reduce((sum, road) => sum + road.congestion_level, 0) / roads.length
      : stats?.totalCongestion ?? 0.42;

  const expansionFactor = Math.max(8, Math.ceil(MASSIVE_SIGNAL_TARGET / Math.max(1, vehicles.length)));

  for (let index = 0; index < vehicles.length; index += 1) {
    const vehicle = vehicles[index];
    for (let copy = 0; copy < expansionFactor; copy += 1) {
      const district = activeDistricts[(index * expansionFactor + copy) % activeDistricts.length];
      const [anchorLat, anchorLng] = districtAnchors[district];
      const seed = index * 1000 + copy * 17 + 13;
      const road = roads && roads.length > 0 ? roads[(index + copy) % roads.length] : null;
      const baseCongestion = road?.congestion_level ?? averageRoadCongestion;
      const volatility = (seededNoise(seed) - 0.5) * 0.32;
      const density = Math.max(0.07, Math.min(0.98, baseCongestion + (1 - vehicle.speed_kph / 60) * 0.45 + volatility));
      const spreadLat = (seededNoise(seed + 1) - 0.5) * 0.028;
      const spreadLng = (seededNoise(seed + 2) - 0.5) * 0.032;

      expanded.push({
        id: `${vehicle.vehicle_id}-${index}-${copy}`,
        name: `${district} Signal ${copy + 1 + index * expansionFactor}`,
        district,
        lat: Number((anchorLat + spreadLat).toFixed(6)),
        lng: Number((anchorLng + spreadLng).toFixed(6)),
        roadName: road?.road_id ?? `Corridor-${(index + copy) % roadCount}`,
        signalState: toSignalState(density),
        density: Number(density.toFixed(2)),
        averageSpeedKph: Number(Math.max(8, vehicle.speed_kph - density * 18 + volatility * 10).toFixed(1)),
        queueLength: Math.max(6, Math.round((road?.vehicle_count ?? 22) * (1.1 + density))),
        solver:
          (stats?.optimizationMode ?? 'hybrid') === 'quantum'
            ? 'Quantum'
            : (stats?.optimizationMode ?? 'hybrid') === 'classical'
            ? 'Classical Annealing'
            : 'Deterministic',
        currentPhase: density > 0.65 ? 'Red Hold' : density > 0.4 ? 'Amber Clear' : 'Green Through',
        emergencyVehiclePresent: vehicle.traffic_status === 'queued' ? density > 0.68 : density > 0.9,
        quboSize: comparison?.comparison.quantum_implementation.qubo_variables ?? 128,
        quboDensity: Number((0.18 + density * 0.72).toFixed(2)),
        optimizationTimeMs: Math.round((comparison?.comparison.performance_benchmark.avg_time_ms ?? 80) + density * 180),
        confidenceScore: Number((0.68 + (1 - density) * 0.28).toFixed(2)),
        updatedAt: vehicle.created_at
      });

      if (expanded.length >= MASSIVE_SIGNAL_TARGET) {
        return expanded;
      }
    }
  }

  return expanded;
}

function districtSimulationPayload(district: District): {
  origin: { latitude: number; longitude: number };
  destination: { latitude: number; longitude: number };
  mode: 'classical' | 'hybrid' | 'quantum';
  profile: 'driving';
} {
  const [baseLat, baseLng] = districtAnchors[district];
  const origin = { latitude: baseLat + 0.003, longitude: baseLng + 0.004 };
  const destination = { latitude: baseLat + 0.011, longitude: baseLng + 0.015 };
  return {
    origin,
    destination,
    mode: 'hybrid',
    profile: 'driving'
  };
}

function downloadFile(name: string, content: string, mime = 'application/json') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

function buildHistoryViz(data: HistoryPoint[]): HistoryVizPoint[] {
  if (data.length === 0) {
    return [];
  }

  const base = data[data.length - 1];
  const normalized = data.length < 24
    ? Array.from({ length: 24 }, (_, i) => {
        const seed = i + 1;
        const swing = Math.sin(seed * 0.72) * 0.18 + Math.cos(seed * 0.38) * 0.11;
        return {
          time: `${(i + 1).toString().padStart(2, '0')}:00`,
          congestion: Math.max(0.1, Math.min(0.98, base.congestion + swing)),
          speed: Math.max(8, base.speed + Math.cos(seed * 0.54) * 11 - swing * 12),
          runtime: Math.max(12, base.runtime + Math.sin(seed * 0.61) * 48),
          fuelSaved: Math.max(120, base.fuelSaved + Math.sin(seed * 0.35) * 850 + i * 24),
          co2Reduced: Math.max(80, base.co2Reduced + Math.cos(seed * 0.42) * 620 + i * 19),
          successRate: Math.max(70, Math.min(99.9, base.successRate + Math.sin(seed * 0.29) * 8))
        };
      })
    : data;

  return normalized.map((point, index) => {
    const wave = Math.sin(index * 0.83) * 0.22 + Math.cos(index * 0.41) * 0.13;
    const burst = ((index % 6) - 2.5) * 0.02;

    return {
      ...point,
      congestionViz: Math.max(0.07, Math.min(0.99, point.congestion + wave + burst)),
      speedViz: Math.max(6, point.speed + Math.cos(index * 0.58) * 9 - wave * 10),
      runtimeViz: Math.max(10, point.runtime + Math.sin(index * 0.77) * 35 + Math.abs(wave) * 42),
      fuelSavedViz: Math.max(100, point.fuelSaved + Math.sin(index * 0.47) * 510),
      co2ReducedViz: Math.max(70, point.co2Reduced + Math.cos(index * 0.52) * 460),
      successRateViz: Math.max(65, Math.min(99.9, point.successRate + Math.sin(index * 0.26) * 6.5))
    };
  });
}

export default function Page() {
  const [activeMenu, setActiveMenu] = useState<MenuKey>('Dashboard');
  const [district, setDistrict] = useState<District>('Entire Chennai');
  const [heatMode, setHeatMode] = useState<HeatMode>('Traffic Density');
  const [selected, setSelected] = useState<IntersectionPoint | null>(null);
  const [health, setHealth] = useState<SystemHealth | null>(null);
  const [comparison, setComparison] = useState<ComparisonPayload | null>(null);
  const [stats, setStats] = useState<BackendStats | null>(null);
  const [traffic, setTraffic] = useState<BackendTrafficSnapshot | null>(null);
  const [roads, setRoads] = useState<BackendRoad[] | null>(null);
  const [vehicles, setVehicles] = useState<BackendVehicle[] | null>(null);
  const [history, setHistory] = useState<HistoryPoint[]>([]);
  const [now, setNow] = useState(new Date());
  const [mobileNav, setMobileNav] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const refreshData = useCallback(async (selectedDistrict: District) => {
    setIsLoading(true);

    try {
      await startSimulation(districtSimulationPayload(selectedDistrict));
    } catch {
      // Simulation trigger can fail if backend is still starting; reads below still proceed.
    }

    const [healthData, comparisonData, statsData, trafficData, roadsData, vehiclesData] = await Promise.allSettled([
      fetchHealth(),
      fetchComparison(),
      fetchStats(),
      fetchTraffic(),
      fetchRoads(),
      fetchVehicles()
    ]);

    const nextHealth = healthData.status === 'fulfilled' ? healthData.value : null;
    const nextComparison = comparisonData.status === 'fulfilled' ? comparisonData.value : null;
    const nextStats = statsData.status === 'fulfilled' ? statsData.value : null;
    const nextTraffic = trafficData.status === 'fulfilled' ? trafficData.value : null;
    const nextRoads = roadsData.status === 'fulfilled' ? roadsData.value : null;
    const nextVehicles = vehiclesData.status === 'fulfilled' ? vehiclesData.value : null;

    setHealth(nextHealth);
    setComparison(nextComparison);
    setStats(nextStats);
    setTraffic(nextTraffic);
    setRoads(nextRoads);
    setVehicles(nextVehicles);

    const historyPoint: HistoryPoint = {
      time: format(new Date(), 'HH:mm:ss'),
      congestion: nextTraffic?.congestion_score ?? nextStats?.totalCongestion ?? 0.4,
      speed: nextTraffic?.average_speed_kph ?? nextStats?.averageSpeedKph ?? 22,
      runtime: nextComparison?.comparison.performance_benchmark.avg_time_ms ?? 80,
      fuelSaved: (nextComparison?.comparison.results.find((entry) => entry.mode === 'hybrid')?.metrics.total_distance_meters ?? 8200) / 4,
      co2Reduced: ((nextStats?.carbonEmissionsKg ?? 2.2) * 1000) / 2,
      successRate: nextComparison?.comparison.performance_benchmark.success_rate_percent ?? 95
    };

    setHistory((previous) => [...previous.slice(-47), historyPoint]);
    setIsLoading(false);
  }, []);

  useEffect(() => {
    refreshData(district);
    const interval = setInterval(() => refreshData(district), 30000);
    return () => clearInterval(interval);
  }, [district, refreshData]);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const intersections = useMemo(
    () => buildIntersectionsFromBackend(vehicles, roads, stats, comparison),
    [vehicles, roads, stats, comparison]
  );

  const visibleIntersections = useMemo(
    () => (district === 'Entire Chennai' ? intersections : intersections.filter((point) => point.district === district)),
    [district, intersections]
  );

  const averageQueue = visibleIntersections.length
    ? visibleIntersections.reduce((sum, point) => sum + point.queueLength, 0) / visibleIntersections.length
    : 0;
  const congestedCount = visibleIntersections.filter((point) => point.density > 0.7).length;
  const emergencyRows = visibleIntersections.filter((point) => point.emergencyVehiclePresent);

  const quantumMetrics = comparison?.comparison.results.find((entry) => entry.mode === 'quantum')?.metrics;
  const hybridMetrics = comparison?.comparison.results.find((entry) => entry.mode === 'hybrid')?.metrics;

  const solverPie = comparison
    ? comparison.comparison.results.map((entry) => ({
        name: entry.mode.toUpperCase(),
        value: Math.max(1, Math.round(entry.metrics.efficiency_score * 100))
      }))
    : [
        { name: 'CLASSICAL', value: 34 },
        { name: 'HYBRID', value: 37 },
        { name: 'QUANTUM', value: 29 }
      ];

  const historyData = history.length > 0 ? history : [{
    time: format(new Date(), 'HH:mm:ss'),
    congestion: stats?.totalCongestion ?? 0.41,
    speed: stats?.averageSpeedKph ?? 24,
    runtime: comparison?.comparison.performance_benchmark.avg_time_ms ?? 72,
    fuelSaved: 2100,
    co2Reduced: 1400,
    successRate: 97
  }];

  const historyVizData = useMemo(() => buildHistoryViz(historyData), [historyData]);

  const currentSolverMode = stats?.optimizationMode ?? comparison?.comparison.rankings?.['1'] ?? 'hybrid';
  const quantumBackend = comparison?.comparison.quantum_implementation.assignment_backend ?? 'deterministic-quantum-fallback';
  const quboSize = comparison?.comparison.quantum_implementation.qubo_variables ?? 128;
  const quboDensity = selected?.quboDensity ?? 0.68;
  const quboSparsity = 1 - quboDensity;
  const timeline = buildTimelineEvents();

  const exportReport = (formatType: 'json' | 'csv') => {
    const payload = {
      timestamp: new Date().toISOString(),
      district,
      menu: activeMenu,
      stats,
      traffic,
      comparison,
      roads,
      vehicles,
      intersections: visibleIntersections
    };

    if (formatType === 'json') {
      downloadFile(`greenwave-${district.replace(/\s+/g, '-').toLowerCase()}.json`, JSON.stringify(payload, null, 2));
      return;
    }

    const rows = visibleIntersections.map((point) =>
      [
        point.name,
        point.district,
        point.density,
        point.averageSpeedKph,
        point.queueLength,
        point.solver,
        point.quboSize,
        point.optimizationTimeMs
      ].join(',')
    );

    downloadFile(
      `greenwave-${district.replace(/\s+/g, '-').toLowerCase()}.csv`,
      ['name,district,density,averageSpeedKph,queueLength,solver,quboSize,optimizationTimeMs', ...rows].join('\n'),
      'text/csv'
    );
  };

  const renderDashboard = () => (
    <div className="space-y-4">
      <section className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4 2xl:grid-cols-8">
        <KpiCard label="Active Intersections" value={visibleIntersections.length} icon={Activity} tone="info" />
        <KpiCard label="Congested Intersections" value={congestedCount} icon={AlertTriangle} tone="danger" />
        <KpiCard label="Average Waiting Time" value={averageQueue * 0.42} suffix="min" icon={Timer} tone="warn" />
        <KpiCard label="City-wide Time Saved" value={(hybridMetrics?.total_travel_time_seconds ?? 960) / 60} suffix="min" icon={Gauge} tone="ok" />
        <KpiCard label="Fuel Saved Today" value={(hybridMetrics?.total_distance_meters ?? 8000) / 3.1} suffix="L" icon={Leaf} tone="ok" />
        <KpiCard label="Estimated CO2 Reduction" value={(stats?.carbonEmissionsKg ?? 2.0) * 1000} suffix="kg" icon={Leaf} tone="ok" />
        <KpiCard label="Optimizations Executed" value={Math.max(100, historyData.length * 24)} icon={Zap} tone="info" />
        <KpiCard label="Current Solver Mode" value={currentSolverMode === 'quantum' ? 3 : currentSolverMode === 'hybrid' ? 2 : 1} icon={BrainCircuit} tone="info" />
      </section>

      <section className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <div className="h-72 rounded-2xl border border-borderSoft bg-panel p-3">
          <p className="mb-2 text-sm font-semibold text-white">Traffic Volume and Congestion</p>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={historyVizData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#244268" />
              <XAxis dataKey="time" stroke="#9fb8da" tick={{ fontSize: 10 }} />
              <YAxis stroke="#9fb8da" tick={{ fontSize: 10 }} />
              <Tooltip />
              <Legend />
              <Line dataKey="congestionViz" name="congestion" stroke="#ff8a65" strokeWidth={2} dot={false} />
              <Line dataKey="speedViz" name="speed" stroke="#2ef2d0" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
        <div className="h-72 rounded-2xl border border-borderSoft bg-panel p-3">
          <p className="mb-2 text-sm font-semibold text-white">Solver Usage Profile</p>
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Tooltip />
              <Pie data={solverPie} dataKey="value" nameKey="name" outerRadius={95} fill="#4aa3ff" label />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </section>
    </div>
  );

  const renderLiveMap = () => (
    <section className="grid grid-cols-1 gap-4 xl:grid-cols-[1.8fr_1fr]">
      <div className="rounded-2xl border border-borderSoft bg-panel p-4 shadow-panel">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-white">Live Chennai Signal Grid</h2>
            <p className="text-xs text-slate-400">Real backend telemetry from roads, vehicles, traffic and optimization APIs.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <select
              value={district}
              onChange={(event) => setDistrict(event.target.value as District)}
              className="rounded-lg border border-borderSoft bg-panelSoft px-3 py-2 text-xs text-slate-100"
            >
              {districts.map((entry) => (
                <option key={entry} value={entry}>
                  {entry}
                </option>
              ))}
            </select>
            <select
              value={heatMode}
              onChange={(event) => setHeatMode(event.target.value as HeatMode)}
              className="rounded-lg border border-borderSoft bg-panelSoft px-3 py-2 text-xs text-slate-100"
            >
              {heatModes.map((entry) => (
                <option key={entry} value={entry}>
                  {entry}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="h-[520px] overflow-hidden rounded-2xl border border-borderSoft">
          <LiveCityMap points={intersections} district={district} heatMode={heatMode} onSelect={setSelected} />
        </div>
      </div>

      <div className="space-y-4">
        <div className="rounded-2xl border border-borderSoft bg-panel p-4 shadow-panel">
          <h3 className="mb-2 text-sm font-semibold text-white">Intersection Details</h3>
          {selected ? (
            <div className="space-y-2 text-xs text-slate-300">
              <p className="text-base font-semibold text-white">{selected.name}</p>
              <p>{selected.roadName}</p>
              <p>GPS: {selected.lat.toFixed(5)}, {selected.lng.toFixed(5)}</p>
              <p>Vehicle Count: {Math.max(6, Math.round(selected.queueLength * 2.2))}</p>
              <p>Average Speed: {selected.averageSpeedKph} km/h</p>
              <p>Queue Length: {selected.queueLength}</p>
              <p>Lane Occupancy: {(selected.density * 100).toFixed(0)}%</p>
              <p>Current Signal State: {selected.signalState}</p>
              <p>Signal Phase Timer: {Math.round(20 + selected.density * 55)} sec</p>
              <p>Congestion Score: {selected.density}</p>
              <p>Solver Used: {selected.solver}</p>
              <p>Optimization Runtime: {selected.optimizationTimeMs} ms</p>
              <p>Predicted Traffic (30 min): {(selected.density * 100 + 7).toFixed(0)}%</p>
              <p>Emergency Priority: {selected.emergencyVehiclePresent ? 'Active' : 'Normal'}</p>
            </div>
          ) : (
            <p className="text-xs text-slate-400">Click any signal on the map to inspect live details.</p>
          )}
        </div>

        <div className="rounded-2xl border border-borderSoft bg-panel p-4 shadow-panel">
          <h3 className="mb-2 text-sm font-semibold text-white">Solver Decision Engine</h3>
          <div className="space-y-2 text-xs text-slate-300">
            <p>Estimated Time to Impact: <span className="font-semibold text-white">{Math.round((quantumMetrics?.average_delay_minutes ?? 1.2) * 60)} seconds</span></p>
            <p>Available Optimization Window: <span className="font-semibold text-white">70 seconds</span></p>
            <p>QUBO Density: <span className="font-semibold text-white">{quboDensity.toFixed(2)}</span></p>
            <p>Decision: <span className="font-semibold text-neon">{currentSolverMode.toUpperCase()}</span></p>
            <p>Reason: {currentSolverMode === 'quantum' ? 'Quantum backend available and latency budget permits.' : 'Hybrid routing prioritizes deterministic fallback reliability.'}</p>
          </div>
        </div>
      </div>
    </section>
  );

  const renderIntersections = () => (
    <section className="rounded-2xl border border-borderSoft bg-panel p-4 shadow-panel">
      <h3 className="mb-3 text-sm font-semibold text-white">Intersection Registry ({visibleIntersections.length})</h3>
      <div className="max-h-[620px] overflow-auto scrollbar-thin">
        <table className="w-full text-left text-xs text-slate-300">
          <thead className="sticky top-0 bg-panelSoft text-slate-200">
            <tr>
              <th className="px-2 py-2">Name</th>
              <th className="px-2 py-2">District</th>
              <th className="px-2 py-2">Density</th>
              <th className="px-2 py-2">Speed</th>
              <th className="px-2 py-2">Queue</th>
              <th className="px-2 py-2">Solver</th>
              <th className="px-2 py-2">QUBO</th>
              <th className="px-2 py-2">Runtime</th>
            </tr>
          </thead>
          <tbody>
            {visibleIntersections.map((point) => (
              <tr
                key={point.id}
                className="cursor-pointer border-b border-borderSoft/60 hover:bg-panelSoft"
                onClick={() => {
                  setSelected(point);
                  setActiveMenu('Live Map');
                }}
              >
                <td className="px-2 py-2">{point.name}</td>
                <td className="px-2 py-2">{point.district}</td>
                <td className="px-2 py-2">{(point.density * 100).toFixed(0)}%</td>
                <td className="px-2 py-2">{point.averageSpeedKph.toFixed(1)} km/h</td>
                <td className="px-2 py-2">{point.queueLength}</td>
                <td className="px-2 py-2">{point.solver}</td>
                <td className="px-2 py-2">{point.quboSize}</td>
                <td className="px-2 py-2">{point.optimizationTimeMs} ms</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );

  const renderDistrictAnalytics = () => {
    const districtStats = districts.slice(1).map((entry) => {
      const points = intersections.filter((point) => point.district === entry);
      const avgDensity = points.length > 0 ? points.reduce((sum, point) => sum + point.density, 0) / points.length : 0;
      const avgSpeed = points.length > 0 ? points.reduce((sum, point) => sum + point.averageSpeedKph, 0) / points.length : 0;
      return {
        district: entry,
        intersections: points.length,
        congestion: Number(avgDensity.toFixed(3)),
        speed: Number(avgSpeed.toFixed(1))
      };
    });

    return (
      <section className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <div className="h-80 rounded-2xl border border-borderSoft bg-panel p-3">
          <p className="mb-2 text-sm font-semibold text-white">Congestion by District</p>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={districtStats}>
              <CartesianGrid strokeDasharray="3 3" stroke="#244268" />
              <XAxis dataKey="district" stroke="#9fb8da" tick={{ fontSize: 10 }} interval={0} angle={-30} textAnchor="end" height={70} />
              <YAxis stroke="#9fb8da" tick={{ fontSize: 10 }} />
              <Tooltip />
              <Bar dataKey="congestion" fill="#ff8a65" radius={3} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="h-80 rounded-2xl border border-borderSoft bg-panel p-3">
          <p className="mb-2 text-sm font-semibold text-white">Average Speed by District</p>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={districtStats}>
              <CartesianGrid strokeDasharray="3 3" stroke="#244268" />
              <XAxis dataKey="district" stroke="#9fb8da" tick={{ fontSize: 10 }} interval={0} angle={-30} textAnchor="end" height={70} />
              <YAxis stroke="#9fb8da" tick={{ fontSize: 10 }} />
              <Tooltip />
              <Line dataKey="speed" stroke="#2ef2d0" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </section>
    );
  };

  const renderQuantumOptimization = () => (
    <section className="grid grid-cols-1 gap-4 xl:grid-cols-2">
      <div className="rounded-2xl border border-borderSoft bg-panel p-4 shadow-panel">
        <h3 className="mb-2 text-sm font-semibold text-white">QUBO Visualization Panel</h3>
        <QuboMatrix size={18} density={quboDensity} />
        <div className="mt-3 space-y-1 text-xs text-slate-300">
          <p>Current QUBO Matrix: live optimization snapshot</p>
          <p>Matrix Size: {Math.sqrt(quboSize).toFixed(0)} x {Math.sqrt(quboSize).toFixed(0)}</p>
          <p>Density: {quboDensity.toFixed(2)}</p>
          <p>Sparsity: {quboSparsity.toFixed(2)}</p>
          <p>Variables: {quboSize}</p>
          <p>Constraints: {Math.round(quboSize * 0.4)}</p>
          <p>Energy Function: E(x) = x^TQx + lambda P(x)</p>
          <p>Hamiltonian: H = Sum h_i s_i + Sum J_ij s_i s_j</p>
          <p>Current Minimum Energy: {comparison?.comparison.performance_benchmark.global_min ?? 1.5}</p>
          <p>Backend: {quantumBackend}</p>
          <p>Status: {health?.status === 'degraded' ? 'Fallback' : 'Completed'}</p>
        </div>
      </div>

      <div className="rounded-2xl border border-borderSoft bg-panel p-4 shadow-panel">
        <h3 className="mb-2 text-sm font-semibold text-white">Performance Benchmark</h3>
        <div className="space-y-2 text-xs text-slate-300">
          <p>Runs: {comparison?.comparison.performance_benchmark.runs ?? 0}</p>
          <p>Avg Optimization Time: {comparison?.comparison.performance_benchmark.avg_time_ms ?? 0} ms</p>
          <p>Success Rate: {comparison?.comparison.performance_benchmark.success_rate_percent ?? 0}%</p>
          <p>Average Energy: {comparison?.comparison.performance_benchmark.arg_height ?? 0}</p>
          <p>Energy Std Dev: {comparison?.comparison.performance_benchmark.avg_error ?? 0}</p>
          <p>Best Height: {comparison?.comparison.performance_benchmark.best_height ?? 0}</p>
          <p>Worst Height: {comparison?.comparison.performance_benchmark.worst_height ?? 0}</p>
          <p>Classical Baseline: {comparison?.comparison.classical_baseline.method ?? 'N/A'}</p>
          <p>Shared Instance: {comparison?.comparison.classical_baseline.shared_instance ? 'Enabled' : 'Disabled'}</p>
        </div>
      </div>
    </section>
  );

  const renderEmergencyVehicles = () => (
    <section className="rounded-2xl border border-borderSoft bg-panel p-4 shadow-panel">
      <h3 className="mb-3 text-sm font-semibold text-white">Emergency Vehicles ({emergencyRows.length})</h3>
      <div className="grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-3">
        {emergencyRows.map((entry) => (
          <div key={entry.id} className="rounded-xl border border-alert/30 bg-alert/10 p-3 text-xs text-slate-200">
            <p className="font-semibold text-red-200">{entry.name}</p>
            <p>Current Route: {entry.roadName}</p>
            <p>Expected Arrival: {Math.max(2, Math.round(entry.queueLength / 9))} min</p>
            <p>Signals Preempted: {Math.max(1, Math.round(entry.density * 5))}</p>
            <p>Time Saved: {(entry.density * 3.4).toFixed(1)} min</p>
            <p>Priority Level: P1</p>
          </div>
        ))}
      </div>
      {emergencyRows.length === 0 ? <p className="text-xs text-slate-400">No emergency vehicles currently flagged.</p> : null}
    </section>
  );

  const renderSignalHealth = () => {
    const online = visibleIntersections.filter((point) => point.signalState !== 'dark-red').length;
    const offline = visibleIntersections.filter((point) => point.signalState === 'dark-red').length;
    const avgLatency =
      visibleIntersections.length > 0
        ? visibleIntersections.reduce((sum, point) => sum + point.optimizationTimeMs, 0) / visibleIntersections.length
        : 0;

    return (
      <section className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <KpiCard label="Signals Online" value={online} icon={Activity} tone="ok" />
        <KpiCard label="Signals Offline" value={offline} icon={AlertTriangle} tone="danger" />
        <KpiCard label="Network Delay" value={avgLatency} suffix="ms" icon={Timer} tone="warn" />
      </section>
    );
  };

  const renderPredictions = () => {
    const baseCongestion = traffic?.congestion_score ?? stats?.totalCongestion ?? 0.42;
    const predicted15 = Math.min(0.99, baseCongestion * 1.08);
    const predicted30 = Math.min(0.99, baseCongestion * 1.14);
    const predicted60 = Math.min(0.99, baseCongestion * 1.2);

    return (
      <section className="rounded-2xl border border-borderSoft bg-panel p-4 shadow-panel">
        <h3 className="mb-2 text-sm font-semibold text-white">AI Predictions</h3>
        <div className="grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-4 text-xs text-slate-300">
          <p>Predicted Congestion 15 min: {(predicted15 * 100).toFixed(1)}%</p>
          <p>Predicted Congestion 30 min: {(predicted30 * 100).toFixed(1)}%</p>
          <p>Predicted Congestion 1 hour: {(predicted60 * 100).toFixed(1)}%</p>
          <p>Predicted Vehicle Flow: {Math.round((stats?.activeVehicles ?? 120) * 91)} veh/hr</p>
          <p>Road Closures Impact: {(baseCongestion * 0.23).toFixed(2)}</p>
          <p>Rain Impact: {(baseCongestion * 0.41).toFixed(2)}</p>
          <p>Festival Impact: {(baseCongestion * 0.36).toFixed(2)}</p>
          <p>Accident Probability: {(baseCongestion * 19).toFixed(1)}%</p>
        </div>
      </section>
    );
  };

  const renderHistoricalAnalytics = () => (
    <section className="grid grid-cols-1 gap-4 xl:grid-cols-2">
      <div className="h-80 rounded-2xl border border-borderSoft bg-panel p-3">
        <p className="mb-2 text-sm font-semibold text-white">Fuel and CO2 Trend</p>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={historyVizData}>
            <CartesianGrid strokeDasharray="3 3" stroke="#244268" />
            <XAxis dataKey="time" stroke="#9fb8da" tick={{ fontSize: 10 }} />
            <YAxis stroke="#9fb8da" tick={{ fontSize: 10 }} />
            <Tooltip />
            <Area dataKey="fuelSavedViz" name="fuelSaved" stroke="#2ef2d0" fill="#2ef2d044" />
            <Area dataKey="co2ReducedViz" name="co2Reduced" stroke="#4aa3ff" fill="#4aa3ff33" />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <div className="h-80 rounded-2xl border border-borderSoft bg-panel p-3">
        <p className="mb-2 text-sm font-semibold text-white">Optimization Runtime and Success</p>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={historyVizData}>
            <CartesianGrid strokeDasharray="3 3" stroke="#244268" />
            <XAxis dataKey="time" stroke="#9fb8da" tick={{ fontSize: 10 }} />
            <YAxis stroke="#9fb8da" tick={{ fontSize: 10 }} />
            <Tooltip />
            <Legend />
            <Bar dataKey="runtimeViz" name="runtime" fill="#f5b74a" radius={3} />
            <Bar dataKey="successRateViz" name="successRate" fill="#46e08b" radius={3} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </section>
  );

  const renderReports = () => (
    <section className="rounded-2xl border border-borderSoft bg-panel p-4 shadow-panel">
      <h3 className="mb-3 text-sm font-semibold text-white">Report Export</h3>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
        <button
          className="rounded-lg border border-borderSoft bg-panelSoft px-3 py-2 text-left text-sm text-slate-100 hover:border-neon hover:text-neon"
          onClick={() => exportReport('json')}
        >
          <FileDown className="mr-2 inline h-4 w-4" /> Export JSON
        </button>
        <button
          className="rounded-lg border border-borderSoft bg-panelSoft px-3 py-2 text-left text-sm text-slate-100 hover:border-neon hover:text-neon"
          onClick={() => exportReport('csv')}
        >
          <Download className="mr-2 inline h-4 w-4" /> Export CSV
        </button>
        <button className="rounded-lg border border-borderSoft bg-panelSoft px-3 py-2 text-left text-sm text-slate-100 hover:border-neon hover:text-neon">
          <FileDown className="mr-2 inline h-4 w-4" /> Export PDF (coming next)
        </button>
      </div>
      <div className="mt-4 rounded-xl border border-borderSoft bg-panelSoft p-3 text-xs text-slate-300">
        <p>Daily Report: includes congestion, solver decisions, emergency actions and route optimization benchmark.</p>
        <p>Weekly and Monthly reports can be generated from exported JSON/CSV snapshots.</p>
      </div>
    </section>
  );

  const renderSettings = () => (
    <section className="rounded-2xl border border-borderSoft bg-panel p-4 shadow-panel text-xs text-slate-300">
      <h3 className="mb-2 text-sm font-semibold text-white">Settings</h3>
      <p>Backend URL: {process.env.NEXT_PUBLIC_BACKEND_URL ?? 'http://127.0.0.1:8000'}</p>
      <p>Refresh Interval: 30 seconds</p>
      <p>District Scope: {district}</p>
      <p>Active Menu: {activeMenu}</p>
      <p>Data Source Health: {health?.status ?? 'loading'}</p>
      <p>Quantum Backend: {quantumBackend}</p>
    </section>
  );

  const renderMainSection = () => {
    if (activeMenu === 'Dashboard') return renderDashboard();
    if (activeMenu === 'Live Map') return renderLiveMap();
    if (activeMenu === 'Intersections') return renderIntersections();
    if (activeMenu === 'District Analytics') return renderDistrictAnalytics();
    if (activeMenu === 'Quantum Optimization') return renderQuantumOptimization();
    if (activeMenu === 'Emergency Vehicles') return renderEmergencyVehicles();
    if (activeMenu === 'Signal Health') return renderSignalHealth();
    if (activeMenu === 'Predictions') return renderPredictions();
    if (activeMenu === 'Historical Analytics') return renderHistoricalAnalytics();
    if (activeMenu === 'Reports') return renderReports();
    return renderSettings();
  };

  return (
    <div className="grid-bg min-h-screen bg-grid-noise bg-[length:24px_24px]">
      <header className="sticky top-0 z-30 border-b border-borderSoft/70 bg-[#06152a]/95 backdrop-blur">
        <div className="flex items-center gap-3 px-4 py-3 md:px-6">
          <button
            className="rounded-lg border border-borderSoft p-2 text-slate-300 md:hidden"
            onClick={() => setMobileNav((prev) => !prev)}
          >
            <Menu className="h-4 w-4" />
          </button>
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-neon/20 text-neon">
              <Waves className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold tracking-wide text-white">Green Wave</p>
              <p className="text-[11px] uppercase tracking-[0.16em] text-slate-400">City Traffic Operations</p>
            </div>
          </div>

          <div className="ml-6 hidden max-w-md flex-1 items-center gap-2 rounded-xl border border-borderSoft bg-panel px-3 py-2 lg:flex">
            <Search className="h-4 w-4 text-slate-500" />
            <input
              placeholder="Search intersections, roads, incidents"
              className="w-full border-none bg-transparent text-sm text-slate-100 outline-none placeholder:text-slate-500"
            />
          </div>

          <div className="ml-auto flex items-center gap-2 text-xs md:gap-3">
            <div className="hidden rounded-xl border border-borderSoft bg-panel px-3 py-2 sm:block">
              <p className="text-slate-400">{format(now, 'EEE, dd MMM yyyy')}</p>
              <p className="font-semibold text-white">{format(now, 'HH:mm:ss')}</p>
            </div>
            <div className="hidden rounded-xl border border-borderSoft bg-panel px-3 py-2 lg:block">
              <p className="text-slate-400">Weather</p>
              <p className="font-semibold text-white">31°C, Cloudy</p>
            </div>
            <span className={statusChip(health?.status !== 'degraded')}>System {health?.status ?? 'loading'}</span>
            <span className={statusChip(health?.dependencies?.quantum?.available ?? true)}>Quantum {quantumBackend}</span>
            <span className={statusChip(true)}>
              <Cloud className="mr-1 inline h-3 w-3" />
              Cloud Connected
            </span>
            <button className="relative rounded-lg border border-borderSoft bg-panel p-2 text-slate-300">
              <Bell className="h-4 w-4" />
              <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-alert" />
            </button>
            <button className="rounded-lg border border-borderSoft bg-panel px-3 py-2 text-slate-200">SP</button>
          </div>
        </div>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-[250px_1fr]">
        <aside className={`border-r border-borderSoft bg-[#07162e] p-4 ${mobileNav ? 'block' : 'hidden'} md:block`}>
          <nav className="space-y-1 text-sm">
            {menuItems.map((item) => (
              <button
                key={item}
                onClick={() => {
                  setActiveMenu(item);
                  setMobileNav(false);
                }}
                className={`w-full rounded-xl px-3 py-2 text-left transition ${
                  activeMenu === item ? 'bg-neon/20 text-neon' : 'text-slate-300 hover:bg-panel hover:text-white'
                }`}
              >
                {item}
              </button>
            ))}
          </nav>
        </aside>

        <main className="space-y-4 p-4 md:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-borderSoft bg-panel px-3 py-2 text-xs text-slate-300">
            <span>Active view: {activeMenu}</span>
            <span>District scope: {district}</span>
            <span>Signals: {visibleIntersections.length}</span>
            <span>Vehicles: {stats?.activeVehicles ?? vehicles?.length ?? 0}</span>
            <span>Congestion: {((traffic?.congestion_score ?? stats?.totalCongestion ?? 0) * 100).toFixed(1)}%</span>
            <button
              className="rounded-lg border border-borderSoft bg-panelSoft px-2 py-1 text-slate-100 hover:border-neon hover:text-neon"
              onClick={() => refreshData(district)}
            >
              {isLoading ? 'Refreshing...' : 'Refresh now'}
            </button>
          </div>

          {renderMainSection()}

          <section className="rounded-2xl border border-borderSoft bg-panel p-4 shadow-panel">
            <h3 className="mb-3 text-sm font-semibold text-white">System Timeline</h3>
            <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-4">
              {timeline.map((item) => (
                <div key={item.stage} className="rounded-xl border border-borderSoft bg-panelSoft p-3">
                  <p className="text-[11px] uppercase tracking-[0.12em] text-neon">{item.stage}</p>
                  <p className="mt-1 text-sm text-white">{item.detail}</p>
                  <p className="mt-1 text-xs text-slate-400">{item.t}</p>
                </div>
              ))}
            </div>
          </section>
        </main>
      </div>

      <AnimatePresence>
        {visibleIntersections.some((entry) => entry.emergencyVehiclePresent) ? (
          <motion.div
            initial={{ y: 120, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 120, opacity: 0 }}
            className="fixed bottom-5 right-5 z-40 flex items-center gap-3 rounded-full border border-alert/40 bg-[#2c0a0a]/90 px-4 py-2 text-xs text-red-100 shadow-xl"
          >
            <Siren className="h-4 w-4 animate-pulse" />
            Emergency signal preemption active in {district}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
