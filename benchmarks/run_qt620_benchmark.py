#!/usr/bin/env python3
from __future__ import annotations

import argparse
import hashlib
import json
import os
from datetime import datetime
from pathlib import Path


def _sha256(path: Path) -> str:
    digest = hashlib.sha256()
    digest.update(path.read_bytes())
    return digest.hexdigest()


def main() -> int:
    parser = argparse.ArgumentParser(description='Run reproducible QT-6.20 benchmark and persist artifacts.')
    parser.add_argument('--runs', type=int, default=5, help='Number of benchmark runs')
    parser.add_argument('--vehicles', type=int, default=20, help='Vehicle count per run')
    parser.add_argument('--max-routes', type=int, default=5, help='Max candidate routes from city graph')
    parser.add_argument('--seed', type=int, default=20260730, help='Base reproducibility seed')
    parser.add_argument('--quantum-mode', type=str, default='qaoa', help='Quantum route mode: qaoa|qiskit|quantum|dwave')
    parser.add_argument('--output-dir', type=str, default='artifacts/benchmarks', help='Output directory for artifacts')
    args = parser.parse_args()

    repo_root = Path(__file__).resolve().parents[1]
    backend_root = repo_root / 'backend'
    os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
    os.chdir(backend_root)

    import sys

    if str(backend_root) not in sys.path:
        sys.path.insert(0, str(backend_root))

    import django

    django.setup()

    from api.services import build_comparison_payload  # pylint: disable=import-error

    timestamp = datetime.utcnow().strftime('%Y%m%dT%H%M%SZ')
    run_dir = repo_root / args.output_dir / f'qt620-{timestamp}'
    run_dir.mkdir(parents=True, exist_ok=True)

    origin = {'latitude': 13.0815, 'longitude': 80.2745}
    destination = {'latitude': 13.0908, 'longitude': 80.2862}

    run_files: list[Path] = []
    summaries: list[dict[str, object]] = []

    for index in range(max(1, args.runs)):
        payload = build_comparison_payload(
            {
                'origin': origin,
                'destination': destination,
                'num_vehicles': args.vehicles,
                'max_routes': args.max_routes,
                'seed': args.seed + index,
                'quantum_mode': args.quantum_mode,
            }
        )

        file_path = run_dir / f'run_{index + 1:03d}.json'
        file_path.write_text(json.dumps(payload, indent=2))
        run_files.append(file_path)

        comparison = payload.get('comparison', {})
        rankings = comparison.get('rankings', {})
        winner = rankings.get('1') if isinstance(rankings, dict) else None
        summaries.append(
            {
                'run': index + 1,
                'seed': args.seed + index,
                'winner': winner,
                'file': file_path.name,
                'sha256': _sha256(file_path),
            }
        )

    manifest = {
        'created_at_utc': timestamp,
        'config': {
            'runs': args.runs,
            'vehicles': args.vehicles,
            'max_routes': args.max_routes,
            'seed': args.seed,
            'quantum_mode': args.quantum_mode,
            'origin': origin,
            'destination': destination,
        },
        'artifacts': summaries,
    }

    manifest_path = run_dir / 'manifest.json'
    manifest_path.write_text(json.dumps(manifest, indent=2))

    latest_path = repo_root / args.output_dir / 'latest.json'
    latest_path.write_text(
        json.dumps(
            {
                'run_directory': str(run_dir.relative_to(repo_root)),
                'manifest': str(manifest_path.relative_to(repo_root)),
                'created_at_utc': timestamp,
            },
            indent=2,
        )
    )

    print(f'Benchmark artifacts written to: {run_dir}')
    print(f'Manifest: {manifest_path}')
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
