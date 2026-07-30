from __future__ import annotations

from dataclasses import dataclass
from typing import Any

try:
    from ortools.linear_solver import pywraplp
except Exception:  # pragma: no cover - optional dependency fallback
    pywraplp = None


@dataclass
class CandidateRouteInput:
    route_id: str
    duration_seconds: float
    distance_meters: float
    overlap_score: float


def _to_float(value: Any, default: float = 0.0) -> float:
    try:
        return float(value)
    except Exception:
        return default


def _normalize_candidates(raw_candidates: list[dict[str, Any]]) -> list[CandidateRouteInput]:
    candidates: list[CandidateRouteInput] = []
    node_sets: list[set[str]] = []

    for index, route in enumerate(raw_candidates):
        nodes = [str(node) for node in route.get('nodes', []) if node]
        node_sets.append(set(nodes))

        candidates.append(
            CandidateRouteInput(
                route_id=str(route.get('id') or route.get('route_id') or f'route-{index + 1}'),
                duration_seconds=max(1.0, _to_float(route.get('duration_seconds') or route.get('durationSeconds'), 1.0)),
                distance_meters=max(1.0, _to_float(route.get('distance_meters') or route.get('distanceMeters'), 1.0)),
                overlap_score=0.0,
            )
        )

    # Estimate overlap as shared-node ratio with peer routes.
    for index, route in enumerate(candidates):
        base = node_sets[index]
        if not base:
            route.overlap_score = 0.15
            continue

        overlap_total = 0.0
        overlap_count = 0
        for peer_index, peer in enumerate(node_sets):
            if peer_index == index or not peer:
                continue
            union = len(base | peer)
            if union == 0:
                continue
            overlap_total += len(base & peer) / union
            overlap_count += 1

        route.overlap_score = overlap_total / overlap_count if overlap_count else 0.1

    return candidates


def _extract_candidates(payload: dict[str, Any]) -> list[dict[str, Any]]:
    explicit = payload.get('candidates')
    if isinstance(explicit, list) and explicit:
        return [entry for entry in explicit if isinstance(entry, dict)]

    cpp_candidates = payload.get('cpp', {}).get('candidates') if isinstance(payload.get('cpp'), dict) else None
    if isinstance(cpp_candidates, list) and cpp_candidates:
        return [entry for entry in cpp_candidates if isinstance(entry, dict)]

    return []


def solve_classical_route_allocation(payload: dict[str, Any]) -> dict[str, Any]:
    vehicle_count = max(1, int(payload.get('vehicleCount', 20)))
    routes_raw = _extract_candidates(payload)

    if not routes_raw:
        return {
            'status': 'error',
            'message': 'No candidate routes provided for classical allocation.',
            'vehicle_count': vehicle_count,
            'routes': [],
        }

    routes = _normalize_candidates(routes_raw)
    route_count = len(routes)

    if pywraplp is None:
        # Deterministic fallback when OR-Tools is not installed in the active environment.
        ranked = sorted(
            routes,
            key=lambda route: (
                route.duration_seconds * (1.0 + route.overlap_score * 0.35),
                route.distance_meters,
            ),
        )

        allocations_map = {route.route_id: 0 for route in routes}
        max_per_route = max(1, int(round(vehicle_count * 0.65)))
        for unit in range(vehicle_count):
            target = ranked[unit % len(ranked)]
            if allocations_map[target.route_id] >= max_per_route:
                for route in ranked:
                    if allocations_map[route.route_id] < max_per_route:
                        target = route
                        break
            allocations_map[target.route_id] += 1

        route_results = []
        for route in routes:
            allocated = allocations_map[route.route_id]
            route_results.append(
                {
                    'route_id': route.route_id,
                    'allocated_vehicles': allocated,
                    'duration_seconds': round(route.duration_seconds, 2),
                    'distance_meters': round(route.distance_meters, 2),
                    'overlap_score': round(route.overlap_score, 4),
                    'load_ratio': round(allocated / vehicle_count, 4),
                }
            )

        weighted_eta_seconds = sum(entry['allocated_vehicles'] * entry['duration_seconds'] for entry in route_results) / max(vehicle_count, 1)
        congestion_proxy = sum((entry['load_ratio'] ** 2) for entry in route_results)
        objective_value = sum(
            entry['allocated_vehicles']
            * (entry['duration_seconds'] / 60.0)
            * (1.0 + entry['overlap_score'] * 0.35)
            for entry in route_results
        )

        return {
            'status': 'ok',
            'message': 'Classical allocation solved with deterministic fallback (OR-Tools unavailable).',
            'vehicle_count': vehicle_count,
            'routes': route_results,
            'metrics': {
                'weighted_eta_seconds': round(weighted_eta_seconds, 2),
                'congestion_proxy': round(congestion_proxy, 4),
                'objective_value': round(objective_value, 4),
            },
        }

    solver = pywraplp.Solver.CreateSolver('CBC')
    if solver is None:
        raise RuntimeError('OR-Tools CBC solver is unavailable.')

    assignment: list[list[pywraplp.Variable]] = []
    for route_index in range(route_count):
        row: list[pywraplp.Variable] = []
        for unit in range(vehicle_count):
            row.append(solver.BoolVar(f'route_{route_index}_unit_{unit}'))
        assignment.append(row)

    # Every vehicle unit is assigned to exactly one route.
    for unit in range(vehicle_count):
        solver.Add(sum(assignment[route_index][unit] for route_index in range(route_count)) == 1)

    # Encourage spread by constraining max load per route.
    max_per_route = max(1, int(round(vehicle_count * 0.65)))
    for route_index in range(route_count):
        solver.Add(sum(assignment[route_index][unit] for unit in range(vehicle_count)) <= max_per_route)

    objective = solver.Objective()

    for route_index, route in enumerate(routes):
        base_minutes = route.duration_seconds / 60.0
        overlap_penalty = 1.0 + route.overlap_score * 0.35
        distance_penalty = 1.0 + min(1.0, route.distance_meters / 100000.0) * 0.1

        for unit in range(vehicle_count):
            # Marginal cost grows with load to reduce congestion.
            congestion_penalty = 1.0 + (unit * 0.045)
            coefficient = base_minutes * overlap_penalty * distance_penalty * congestion_penalty
            objective.SetCoefficient(assignment[route_index][unit], coefficient)

    objective.SetMinimization()

    status = solver.Solve()
    if status not in (pywraplp.Solver.OPTIMAL, pywraplp.Solver.FEASIBLE):
        return {
            'status': 'error',
            'message': 'Classical optimization did not find a feasible allocation.',
            'vehicle_count': vehicle_count,
            'routes': [],
        }

    allocations: list[int] = []
    for route_index in range(route_count):
        allocations.append(int(round(sum(assignment[route_index][unit].solution_value() for unit in range(vehicle_count)))))

    route_results = []
    for route, allocated in zip(routes, allocations):
        route_results.append(
            {
                'route_id': route.route_id,
                'allocated_vehicles': allocated,
                'duration_seconds': round(route.duration_seconds, 2),
                'distance_meters': round(route.distance_meters, 2),
                'overlap_score': round(route.overlap_score, 4),
                'load_ratio': round(allocated / vehicle_count, 4),
            }
        )

    weighted_eta_seconds = sum(entry['allocated_vehicles'] * entry['duration_seconds'] for entry in route_results) / max(vehicle_count, 1)
    congestion_proxy = sum((entry['load_ratio'] ** 2) for entry in route_results)

    return {
        'status': 'ok',
        'message': 'Classical route allocation solved with OR-Tools.',
        'vehicle_count': vehicle_count,
        'routes': route_results,
        'metrics': {
            'weighted_eta_seconds': round(weighted_eta_seconds, 2),
            'congestion_proxy': round(congestion_proxy, 4),
            'objective_value': round(objective.Value(), 4),
        },
    }