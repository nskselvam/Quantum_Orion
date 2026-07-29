from __future__ import annotations

from dataclasses import dataclass
from typing import Any

from .annealing.simulator import AnnealingResult, anneal
from .decoder.route_decoder import decode_route
from .dwave.adapter import solve as solve_dwave
from .ising.converter import qubo_to_ising
from .qiskit.adapter import solve as solve_qiskit
from .qubo.generator import build_qubo
from .qubo.model import QuboProblem


@dataclass
class QuantumOptimizationResult:
    route_id: str
    backend: str
    score: float
    bitstring: list[int]
    route: list[str]
    qubo_variables: int
    ising_energy: float
    payload: dict[str, Any]


def _select_backend(route_mode: str, problem: QuboProblem) -> tuple[str, AnnealingResult]:
    normalized_mode = route_mode.lower().strip()
    if normalized_mode == 'qiskit':
        adapter_result = solve_qiskit(problem)
        return adapter_result.backend, adapter_result.annealing_result

    if normalized_mode == 'dwave':
        adapter_result = solve_dwave(problem)
        return adapter_result.backend, adapter_result.annealing_result

    ising_model = qubo_to_ising(build_qubo(problem))
    annealing_result = anneal(ising_model)
    return annealing_result.backend, annealing_result


def solve_route_qubo(problem: QuboProblem) -> QuantumOptimizationResult:
    qubo_model = build_qubo(problem)
    ising_model = qubo_to_ising(qubo_model)
    backend, annealing_result = _select_backend(problem.route_mode, problem)
    route = decode_route(annealing_result.bitstring, problem.graph_nodes)

    score = max(0.0, 1.0 - (problem.congestion_score * 0.45) - (problem.traffic_multiplier - 1.0) * 0.15 - (annealing_result.energy * 0.01))

    return QuantumOptimizationResult(
        route_id=problem.route_id,
        backend=backend,
        score=round(score, 4),
        bitstring=annealing_result.bitstring,
        route=route,
        qubo_variables=qubo_model.variables,
        ising_energy=round(annealing_result.energy, 4),
        payload={
            'route_mode': problem.route_mode,
            'graph_nodes': problem.graph_nodes,
            'graph_edges': problem.graph_edges,
            'distance_meters': problem.distance_meters,
            'travel_time_seconds': problem.travel_time_seconds,
            'congestion_score': problem.congestion_score,
            'traffic_multiplier': problem.traffic_multiplier,
            'qubo': {
                'variables': qubo_model.variables,
                'matrix': qubo_model.matrix,
                'offset': qubo_model.offset,
            },
            'ising': {
                'h': ising_model.h,
                'j': ising_model.j,
                'offset': ising_model.offset,
            },
            'annealing': {
                'bitstring': annealing_result.bitstring,
                'energy': annealing_result.energy,
                'backend': annealing_result.backend,
            },
        },
    )
