import { addMinutes, formatISO } from 'date-fns';
import type { District, IntersectionPoint } from './types';

const districts: District[] = [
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

const anchors: Record<District, [number, number]> = {
  'Entire Chennai': [13.067439, 80.237617],
  Egmore: [13.0796, 80.2614],
  'T Nagar': [13.0418, 80.2337],
  'Anna Nagar': [13.0850, 80.2101],
  Velachery: [12.9755, 80.2200],
  Guindy: [13.0067, 80.2206],
  Tambaram: [12.9249, 80.1000],
  Adyar: [13.0012, 80.2565],
  Mylapore: [13.0352, 80.2696],
  Kodambakkam: [13.0524, 80.2256],
  Porur: [13.0386, 80.1548],
  Chromepet: [12.9516, 80.1462]
};

function seededFloat(seed: number) {
  const x = Math.sin(seed) * 10000;
  return x - Math.floor(x);
}

export function buildIntersections(): IntersectionPoint[] {
  const points: IntersectionPoint[] = [];
  let index = 0;

  for (const district of districts) {
    const anchor = anchors[district];
    for (let i = 0; i < 12; i += 1) {
      const r1 = seededFloat(index * 3.13 + i);
      const r2 = seededFloat(index * 5.37 + i * 2.4);
      const density = 0.22 + seededFloat(index * 7.91) * 0.7;
      const signalState = density > 0.82 ? 'dark-red' : density > 0.66 ? 'red' : density > 0.44 ? 'yellow' : 'green';
      const solver: IntersectionPoint['solver'] = density > 0.72 ? 'Quantum' : density > 0.5 ? 'Classical Annealing' : 'Deterministic';

      points.push({
        id: `${district.replace(/\s/g, '').toLowerCase()}-${i}`,
        name: `${district} Junction ${i + 1}`,
        district,
        lat: anchor[0] + (r1 - 0.5) * 0.03,
        lng: anchor[1] + (r2 - 0.5) * 0.03,
        roadName: `${district} Main Corridor ${i + 1}`,
        signalState,
        density: Number(density.toFixed(2)),
        averageSpeedKph: Number((12 + (1 - density) * 36).toFixed(1)),
        queueLength: Math.round(8 + density * 58),
        solver,
        currentPhase: signalState === 'green' ? 'Green Through' : signalState === 'yellow' ? 'Amber Clear' : 'Red Hold',
        emergencyVehiclePresent: seededFloat(index * 11.19) > 0.91,
        quboSize: Math.round(80 + density * 260),
        quboDensity: Number((0.15 + density * 0.72).toFixed(2)),
        optimizationTimeMs: Math.round(35 + density * 180),
        confidenceScore: Number((0.72 + seededFloat(index * 2.8) * 0.26).toFixed(2)),
        updatedAt: formatISO(addMinutes(new Date(), -Math.round(seededFloat(index * 9.7) * 4)))
      });
      index += 1;
    }
  }

  return points;
}

export function buildTimelineEvents() {
  return [
    { stage: 'Detection', detail: 'Edge camera cluster #E-14 detected abrupt queue rise (+27%).', t: '10:12:08' },
    { stage: 'AI Prediction', detail: '30-min congestion risk escalated for Kodambakkam-Arterial-2.', t: '10:12:11' },
    { stage: 'QUBO Generated', detail: 'Route-assignment QUBO generated: 648 vars, density 0.68.', t: '10:12:13' },
    { stage: 'Solver Selected', detail: 'Local Classical Annealing selected due cloud latency window mismatch.', t: '10:12:14' },
    { stage: 'Optimization Complete', detail: 'Optimal allocation score 0.5476 in 178 ms.', t: '10:12:15' },
    { stage: 'Signal Updated', detail: '22 junction phase offsets updated, 6 emergency preemptions applied.', t: '10:12:18' },
    { stage: 'Traffic Improved', detail: 'City corridor delay down 9.8%, average speed up 7.3%.', t: '10:13:10' }
  ];
}
