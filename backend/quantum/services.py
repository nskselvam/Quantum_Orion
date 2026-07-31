from dataclasses import dataclass
from pathlib import Path
import sys
from typing import Any

from .allocation import QuantumAllocationResult, solve_quantum_route_allocation


PROJECT_ROOT = Path(__file__).resolve().parents[2]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from quantum_engine.optimizer import QuantumOptimizationResult, solve_route_qubo
from quantum_engine.qubo.model import QuboProblem


@dataclass
class QuantumSolution:
    route_id: str
    score: float
    backend: str
    payload: dict[str, Any]


@dataclass
class QuantumAllocationSolution:
    status: str
    backend: str
    vehicle_count: int
    routes: list[dict[str, Any]]
    metrics: dict[str, float]


def solve_qubo(route_id: str, payload: dict[str, Any]) -> QuantumSolution:
    cpp_payload = payload.get('cpp', {})
    ml_payload = payload.get('ml', {})
    mode = str(payload.get('mode', 'hybrid'))

    problem = QuboProblem(
        route_id=route_id,
        graph_nodes=int(cpp_payload.get('graph_nodes', 2)),
        graph_edges=int(cpp_payload.get('graph_edges', 1)),
        distance_meters=float(cpp_payload.get('distance_meters', 0.0)),
        travel_time_seconds=float(cpp_payload.get('travel_time_seconds', 0.0)),
        congestion_score=float(ml_payload.get('congestion_score', 0.0)),
        traffic_multiplier=float(cpp_payload.get('traffic_multiplier', ml_payload.get('traffic_multiplier', 1.0))),
        route_mode=mode,
        metadata=payload,
    )

    result: QuantumOptimizationResult = solve_route_qubo(problem)
    return QuantumSolution(
        route_id=result.route_id,
        score=result.score,
        backend=result.backend,
        payload=result.payload,
    )


def solve_allocation_qubo(candidates: list[dict[str, Any]], vehicle_count: int, *, seed: int = 42, num_reads: int = 128) -> QuantumAllocationSolution:
    result: QuantumAllocationResult = solve_quantum_route_allocation(
        candidates,
        vehicle_count,
        seed=seed,
        num_reads=num_reads,
    )
    return QuantumAllocationSolution(
        status=result.status,
        backend=result.backend,
        vehicle_count=result.vehicle_count,
        routes=result.routes,
        metrics=result.metrics,
    )
