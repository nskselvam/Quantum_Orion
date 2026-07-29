from pathlib import Path
import json
import os
import subprocess
from typing import Any


BACKEND_DIR = Path(__file__).resolve().parent.parent
CPP_ENGINE_DIR = BACKEND_DIR.parent / 'cpp_engine'
DEFAULT_CPP_CLI = CPP_ENGINE_DIR / 'build' / 'quantum_orion_route_cli'


def get_cpp_route_cli_path() -> Path:
    configured_path = os.getenv('QUANTUM_ORION_CPP_ROUTE_CLI', '').strip()
    if configured_path:
        return Path(configured_path).expanduser().resolve()

    return DEFAULT_CPP_CLI


def run_cpp_route_solver(
    *,
    route_id: str,
    source_label: str,
    destination_label: str,
    origin: tuple[float, float],
    destination: tuple[float, float],
    profile: str,
    congestion_level: float,
    route_mode: str,
) -> dict[str, Any]:
    executable = get_cpp_route_cli_path()
    if not executable.exists():
        raise FileNotFoundError(
            f'C++ route engine not found at {executable}. Build cpp_engine first or set QUANTUM_ORION_CPP_ROUTE_CLI.'
        )

    command = [
        str(executable),
        route_id,
        source_label,
        destination_label,
        str(origin[0]),
        str(origin[1]),
        str(destination[0]),
        str(destination[1]),
        profile,
        f'{congestion_level}',
        route_mode,
    ]

    completed = subprocess.run(command, capture_output=True, text=True, check=False)
    if completed.returncode != 0:
        stderr = completed.stderr.strip() or completed.stdout.strip() or 'unknown C++ engine failure'
        raise RuntimeError(f'C++ route engine failed: {stderr}')

    try:
        return json.loads(completed.stdout)
    except json.JSONDecodeError as exc:
        raise RuntimeError(f'Invalid JSON from C++ route engine: {completed.stdout.strip()}') from exc
