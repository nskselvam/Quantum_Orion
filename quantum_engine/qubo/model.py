from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any


@dataclass
class QuboProblem:
    route_id: str
    graph_nodes: int
    graph_edges: int
    distance_meters: float
    travel_time_seconds: float
    congestion_score: float
    traffic_multiplier: float
    route_mode: str = 'hybrid'
    metadata: dict[str, Any] = field(default_factory=dict)


@dataclass
class QuboModel:
    variables: int
    matrix: list[list[float]]
    offset: float = 0.0
