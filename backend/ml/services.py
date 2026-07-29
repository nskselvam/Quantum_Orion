from dataclasses import dataclass
from pathlib import Path
import json
import os
import subprocess
from typing import Any


BACKEND_DIR = Path(__file__).resolve().parent.parent
ML_ENGINE_DIR = BACKEND_DIR.parent / 'ml_engine'
DEFAULT_ML_PREDICTOR = ML_ENGINE_DIR / 'build' / 'quantum_orion_ml_predictor'


@dataclass
class TrafficPrediction:
    route_id: str
    congestion_score: float
    average_speed_kph: float
    estimated_delay_minutes: float


def get_ml_predictor_path() -> Path:
    configured_path = os.getenv('QUANTUM_ORION_ML_PREDICTOR', '').strip()
    if configured_path:
        return Path(configured_path).expanduser().resolve()

    return DEFAULT_ML_PREDICTOR


def predict_traffic(
    route_id: str,
    distance_meters: float = 0.0,
    travel_time_seconds: float = 0.0,
    graph_nodes: int = 2,
    graph_edges: int = 1,
    traffic_multiplier_hint: float = 1.0,
) -> TrafficPrediction:
    executable = get_ml_predictor_path()
    if not executable.exists():
        raise FileNotFoundError(
            f'C++ ML predictor not found at {executable}. Build ml_engine first or set QUANTUM_ORION_ML_PREDICTOR.'
        )

    command = [
        str(executable),
        route_id,
        str(distance_meters),
        str(travel_time_seconds),
        str(graph_nodes),
        str(graph_edges),
        str(traffic_multiplier_hint),
    ]

    completed = subprocess.run(command, capture_output=True, text=True, check=False)
    if completed.returncode != 0:
        stderr = completed.stderr.strip() or completed.stdout.strip() or 'unknown ML predictor failure'
        raise RuntimeError(f'C++ ML predictor failed: {stderr}')

    try:
        result: dict[str, Any] = json.loads(completed.stdout)
    except json.JSONDecodeError as exc:
        raise RuntimeError(f'Invalid JSON from C++ ML predictor: {completed.stdout.strip()}') from exc

    return TrafficPrediction(
        route_id=str(result.get('route_id', route_id)),
        congestion_score=float(result.get('congestion_score', 0.0)),
        average_speed_kph=float(result.get('average_speed_kph', 0.0)),
        estimated_delay_minutes=float(result.get('estimated_delay_minutes', 0.0)),
    )
