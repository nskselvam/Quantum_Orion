from __future__ import annotations

from dataclasses import dataclass
from typing import Any


@dataclass
class QuantumAllocationResult:
    status: str
    backend: str
    vehicle_count: int
    routes: list[dict[str, Any]]
    metrics: dict[str, float]


def _try_import_dwave_sampler() -> Any | None:
    try:
        from dwave.samplers import SimulatedAnnealingSampler  # type: ignore

        return SimulatedAnnealingSampler
    except Exception:
        return None


def _try_import_dimod() -> Any | None:
    try:
        import dimod  # type: ignore

        return dimod
    except Exception:
        return None


def _route_unit_cost(route: dict[str, Any]) -> float:
    duration_seconds = float(route.get('duration_seconds', 1.0))
    overlap_score = float(route.get('overlap_score', 0.1))
    distance_meters = float(route.get('distance_meters', 1.0))

    base_minutes = duration_seconds / 60.0
    overlap_penalty = 1.0 + overlap_score * 0.45
    distance_penalty = 1.0 + min(1.0, distance_meters / 100000.0) * 0.12
    return base_minutes * overlap_penalty * distance_penalty


def solve_quantum_route_allocation(
    candidates: list[dict[str, Any]],
    vehicle_count: int,
    *,
    seed: int = 42,
    num_reads: int = 128,
) -> QuantumAllocationResult:
    if not candidates:
        return QuantumAllocationResult(
            status='error',
            backend='unavailable',
            vehicle_count=vehicle_count,
            routes=[],
            metrics={},
        )

    SimulatedAnnealingSampler = _try_import_dwave_sampler()
    dimod = _try_import_dimod()
    if dimod is None:
        ranked = sorted(
            candidates,
            key=lambda route: (
                _route_unit_cost(route),
                float(route.get('distance_meters', 0.0)),
            ),
        )
        allocations_map = {str(route.get('route_id') or route.get('id')): 0 for route in ranked}
        for unit in range(vehicle_count):
            selected = ranked[unit % len(ranked)]
            allocations_map[str(selected.get('route_id') or selected.get('id'))] += 1

        route_results = []
        for route in candidates:
            route_id = str(route.get('route_id') or route.get('id'))
            allocated = allocations_map.get(route_id, 0)
            route_results.append(
                {
                    'route_id': route_id,
                    'allocated_vehicles': int(allocated),
                    'duration_seconds': round(float(route.get('duration_seconds', 0.0)), 2),
                    'distance_meters': round(float(route.get('distance_meters', 0.0)), 2),
                    'overlap_score': round(float(route.get('overlap_score', 0.0)), 4),
                    'load_ratio': round(float(allocated) / max(vehicle_count, 1), 4),
                }
            )

        weighted_eta_seconds = (
            sum(entry['allocated_vehicles'] * entry['duration_seconds'] for entry in route_results) / max(vehicle_count, 1)
        )
        congestion_proxy = sum((entry['load_ratio'] ** 2) for entry in route_results)

        return QuantumAllocationResult(
            status='ok',
            backend='deterministic-quantum-fallback',
            vehicle_count=vehicle_count,
            routes=route_results,
            metrics={
                'weighted_eta_seconds': round(weighted_eta_seconds, 2),
                'congestion_proxy': round(congestion_proxy, 4),
                'objective_value': round(sum(entry['allocated_vehicles'] * entry['duration_seconds'] for entry in route_results), 4),
            },
        )

    route_count = len(candidates)
    bqm = dimod.BinaryQuadraticModel({}, {}, 0.0, dimod.BINARY)

    assignment_penalty = 4.5
    load_balance_penalty = 0.08

    for vehicle in range(vehicle_count):
        for route_index, route in enumerate(candidates):
            var = f'x_{vehicle}_{route_index}'
            bqm.add_variable(var, _route_unit_cost(route) - assignment_penalty)

        for first in range(route_count):
            for second in range(first + 1, route_count):
                bqm.add_interaction(
                    f'x_{vehicle}_{first}',
                    f'x_{vehicle}_{second}',
                    2.0 * assignment_penalty,
                )

    for route_index, route in enumerate(candidates):
        overlap = float(route.get('overlap_score', 0.1))
        route_penalty = load_balance_penalty * (1.0 + overlap)
        for first_vehicle in range(vehicle_count):
            for second_vehicle in range(first_vehicle + 1, vehicle_count):
                bqm.add_interaction(
                    f'x_{first_vehicle}_{route_index}',
                    f'x_{second_vehicle}_{route_index}',
                    route_penalty,
                )

    backend = 'dimod-exact'
    if SimulatedAnnealingSampler is not None:
        sampler = SimulatedAnnealingSampler()
        sample_kwargs: dict[str, Any] = {'num_reads': max(16, int(num_reads))}
        try:
            sample_kwargs['seed'] = int(seed)
            sampleset = sampler.sample(bqm, **sample_kwargs)
        except TypeError:
            sample_kwargs.pop('seed', None)
            sampleset = sampler.sample(bqm, **sample_kwargs)
        backend = 'dwave-simulated-annealing'
    else:
        # Exact solve is practical only for very small instances.
        if len(bqm.variables) > 22:
            sampler = dimod.SimulatedAnnealingSampler()
            sampleset = sampler.sample(bqm, num_reads=max(16, int(num_reads)))
            backend = 'dimod-simulated-annealing'
        else:
            sampler = dimod.ExactSolver()
            sampleset = sampler.sample(bqm)

    best = sampleset.first.sample
    energy = float(sampleset.first.energy)

    allocations = [0 for _ in range(route_count)]
    for vehicle in range(vehicle_count):
        assigned_route = None
        for route_index in range(route_count):
            if int(best.get(f'x_{vehicle}_{route_index}', 0)) > 0:
                assigned_route = route_index
                break

        if assigned_route is None:
            # Enforce one-route assignment if sampler returns infeasible sample.
            min_route = min(range(route_count), key=lambda idx: _route_unit_cost(candidates[idx]))
            assigned_route = min_route

        allocations[assigned_route] += 1

    route_results = []
    for route, allocated in zip(candidates, allocations):
        route_results.append(
            {
                'route_id': route.get('route_id') or route.get('id'),
                'allocated_vehicles': int(allocated),
                'duration_seconds': round(float(route.get('duration_seconds', 0.0)), 2),
                'distance_meters': round(float(route.get('distance_meters', 0.0)), 2),
                'overlap_score': round(float(route.get('overlap_score', 0.0)), 4),
                'load_ratio': round(float(allocated) / max(vehicle_count, 1), 4),
            }
        )

    weighted_eta_seconds = (
        sum(entry['allocated_vehicles'] * entry['duration_seconds'] for entry in route_results) / max(vehicle_count, 1)
    )
    congestion_proxy = sum((entry['load_ratio'] ** 2) for entry in route_results)

    return QuantumAllocationResult(
        status='ok',
        backend=backend,
        vehicle_count=vehicle_count,
        routes=route_results,
        metrics={
            'weighted_eta_seconds': round(weighted_eta_seconds, 2),
            'congestion_proxy': round(congestion_proxy, 4),
            'objective_value': round(energy, 4),
        },
    )
