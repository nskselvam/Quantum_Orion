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


def _spin_energy(model, spins: list[int]) -> float:
    energy = model.offset

    for index, spin in enumerate(spins):
        energy += model.h[index] * spin

    for row in range(len(spins)):
        for column in range(row + 1, len(spins)):
            energy += model.j[row][column] * spins[row] * spins[column]

    return energy


def _bits_to_spins(bitstring: list[int]) -> list[int]:
    return [1 if bit > 0 else -1 for bit in bitstring]


def _spins_to_bits(spins: list[int]) -> list[int]:
    return [1 if spin > 0 else 0 for spin in spins]


def _classical_seed(model) -> list[int]:
    seed: list[int] = []
    for index in range(len(model.h)):
        influence = model.h[index]
        for other_index in range(len(model.h)):
            if other_index == index:
                continue
            low = min(index, other_index)
            high = max(index, other_index)
            influence += model.j[low][high]
        seed.append(1 if influence <= 0.0 else -1)
    return seed


def _local_refine(model, initial_spins: list[int]) -> AnnealingResult:
    spins = initial_spins[:]
    best_energy = _spin_energy(model, spins)

    while True:
        best_candidate = None
        candidate_energy = best_energy

        for index in range(len(spins)):
            flipped = spins[:]
            flipped[index] *= -1
            energy = _spin_energy(model, flipped)
            if energy < candidate_energy:
                candidate_energy = energy
                best_candidate = flipped

        if best_candidate is None:
            break

        spins = best_candidate
        best_energy = candidate_energy

    return AnnealingResult(bitstring=_spins_to_bits(spins), energy=best_energy, backend='classical-greedy')


def _select_backend(route_mode: str, problem: QuboProblem, ising_model) -> tuple[str, AnnealingResult, dict[str, Any]]:
    normalized_mode = route_mode.lower().strip()
    if normalized_mode == 'qaoa':
        adapter_result = solve_qiskit(QuboProblem(
            route_id=problem.route_id,
            graph_nodes=problem.graph_nodes,
            graph_edges=problem.graph_edges,
            distance_meters=problem.distance_meters,
            travel_time_seconds=problem.travel_time_seconds,
            congestion_score=problem.congestion_score,
            traffic_multiplier=problem.traffic_multiplier,
            route_mode='qaoa',
            metadata=problem.metadata,
        ))
        return adapter_result.backend, adapter_result.annealing_result, {
            'strategy': 'qaoa-adapter',
        }

    if normalized_mode == 'qiskit':
        adapter_result = solve_qiskit(problem)
        return adapter_result.backend, adapter_result.annealing_result, {
            'strategy': 'qiskit-adapter',
        }

    if normalized_mode == 'dwave':
        adapter_result = solve_dwave(problem)
        return adapter_result.backend, adapter_result.annealing_result, {
            'strategy': 'dwave-adapter',
        }

    if normalized_mode == 'hybrid':
        classical_seed = _classical_seed(ising_model)
        classical_result = _local_refine(ising_model, classical_seed)
        annealed_result = anneal(ising_model, initial_spins=_bits_to_spins(classical_result.bitstring))
        selected_result = classical_result if classical_result.energy <= annealed_result.energy else annealed_result
        return 'hybrid-composite', selected_result, {
            'strategy': 'classical-seeded-annealing',
            'classical': {
                'backend': classical_result.backend,
                'bitstring': classical_result.bitstring,
                'energy': round(classical_result.energy, 4),
            },
            'annealing': {
                'backend': annealed_result.backend,
                'bitstring': annealed_result.bitstring,
                'energy': round(annealed_result.energy, 4),
            },
            'selected': {
                'backend': selected_result.backend,
                'bitstring': selected_result.bitstring,
                'energy': round(selected_result.energy, 4),
            },
        }

    annealing_result = anneal(ising_model)
    return annealing_result.backend, annealing_result, {
        'strategy': 'simulated-annealing',
    }


def solve_route_qubo(problem: QuboProblem) -> QuantumOptimizationResult:
    qubo_model = build_qubo(problem)
    ising_model = qubo_to_ising(qubo_model)
    backend, annealing_result, strategy_payload = _select_backend(problem.route_mode, problem, ising_model)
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
            'hybrid': strategy_payload if problem.route_mode.lower().strip() == 'hybrid' else None,
        },
    )
