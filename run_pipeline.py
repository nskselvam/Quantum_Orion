#!/usr/bin/env python3
"""
Quantum Orion Full Pipeline Runner
Executes CPP -> ML -> Quantum in sequence with visible outputs
Usage: python run_pipeline.py [lat_origin] [lng_origin] [lat_dest] [lng_dest] [mode]
"""

import sys
import json
import subprocess
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parent
CPP_CLI = PROJECT_ROOT / 'cpp_engine' / 'build' / 'quantum_orion_route_cli'
ML_PREDICTOR = PROJECT_ROOT / 'ml_engine' / 'build' / 'quantum_orion_ml_predictor'


def run_cpp(route_id: str, lat_o: float, lng_o: float, lat_d: float, lng_d: float, mode: str) -> dict:
    """Run C++ route engine."""
    print("\n" + "="*80)
    print("STAGE 1: C++ ROUTE ENGINE")
    print("="*80)
    
    if not CPP_CLI.exists():
        print(f"ERROR: CPP binary not found at {CPP_CLI}")
        sys.exit(1)
    
    cmd = [
        str(CPP_CLI),
        route_id,
        'Source',
        'Destination',
        str(lat_o),
        str(lng_o),
        str(lat_d),
        str(lng_d),
        'driving',
        '0.35',
        mode,
    ]
    
    print(f"Command: {' '.join(cmd)}\n")
    result = subprocess.run(cmd, capture_output=True, text=True)
    
    if result.returncode != 0:
        print(f"ERROR: {result.stderr}")
        sys.exit(1)
    
    cpp_output = json.loads(result.stdout)
    print("CPP Output (formatted):")
    print(json.dumps(cpp_output, indent=2))
    
    return cpp_output


def run_ml(route_id: str, cpp_output: dict) -> dict:
    """Run ML predictor using CPP outputs."""
    print("\n" + "="*80)
    print("STAGE 2: ML TRAFFIC PREDICTOR")
    print("="*80)
    
    if not ML_PREDICTOR.exists():
        print(f"ERROR: ML binary not found at {ML_PREDICTOR}")
        sys.exit(1)
    
    cpp_data = cpp_output['cpp']
    distance = cpp_data['distance_meters']
    travel_time = cpp_data['travel_time_seconds']
    graph_nodes = cpp_data['graph_nodes']
    graph_edges = cpp_data['graph_edges']
    traffic_mult = cpp_data['traffic_multiplier']
    
    cmd = [
        str(ML_PREDICTOR),
        route_id,
        str(distance),
        str(travel_time),
        str(graph_nodes),
        str(graph_edges),
        str(traffic_mult),
    ]
    
    print(f"Command: {' '.join(cmd)}\n")
    print(f"  distance_meters: {distance}")
    print(f"  travel_time_seconds: {travel_time}")
    print(f"  graph_nodes: {graph_nodes}")
    print(f"  graph_edges: {graph_edges}")
    print(f"  traffic_multiplier: {traffic_mult}\n")
    
    result = subprocess.run(cmd, capture_output=True, text=True)
    
    if result.returncode != 0:
        print(f"ERROR: {result.stderr}")
        sys.exit(1)
    
    ml_output = json.loads(result.stdout)
    print("ML Output (formatted):")
    print(json.dumps(ml_output, indent=2))
    
    return ml_output


def run_quantum(route_id: str, cpp_output: dict, ml_output: dict, mode: str) -> dict:
    """Run Quantum optimizer using CPP and ML outputs."""
    print("\n" + "="*80)
    print("STAGE 3: QUANTUM OPTIMIZER")
    print("="*80)
    
    sys.path.insert(0, str(PROJECT_ROOT))
    from quantum_engine.optimizer import solve_route_qubo
    from quantum_engine.qubo.model import QuboProblem
    
    cpp_data = cpp_output['cpp']
    ml_data = ml_output
    
    payload = {
        'cpp': {
            'graph_nodes': cpp_data['graph_nodes'],
            'graph_edges': cpp_data['graph_edges'],
            'distance_meters': cpp_data['distance_meters'],
            'travel_time_seconds': cpp_data['travel_time_seconds'],
            'traffic_multiplier': cpp_data['traffic_multiplier'],
        },
        'ml': {
            'congestion_score': ml_data['congestion_score'],
            'average_speed_kph': ml_data['average_speed_kph'],
            'estimated_delay_minutes': ml_data['estimated_delay_minutes'],
        },
        'mode': mode,
    }
    
    print(f"Quantum Problem Input:")
    print(json.dumps(payload, indent=2))
    print()
    
    problem = QuboProblem(
        route_id=route_id,
        graph_nodes=int(payload['cpp']['graph_nodes']),
        graph_edges=int(payload['cpp']['graph_edges']),
        distance_meters=float(payload['cpp']['distance_meters']),
        travel_time_seconds=float(payload['cpp']['travel_time_seconds']),
        congestion_score=float(payload['ml']['congestion_score']),
        traffic_multiplier=float(payload['cpp']['traffic_multiplier']),
        route_mode=mode,
        metadata=payload,
    )
    
    result = solve_route_qubo(problem)
    
    quantum_output = {
        'route_id': result.route_id,
        'backend': result.backend,
        'score': result.score,
        'qubo_variables': result.qubo_variables,
        'ising_energy': result.ising_energy,
        'bitstring': result.bitstring,
        'route': result.route,
    }
    
    print("Quantum Output (formatted):")
    print(json.dumps(quantum_output, indent=2))
    
    return quantum_output


def main():
    if len(sys.argv) < 5:
        print("Usage: python run_pipeline.py <lat_origin> <lng_origin> <lat_dest> <lng_dest> [mode]")
        print("Example: python run_pipeline.py 13.0815 80.2745 13.0908 80.2862 hybrid")
        sys.exit(1)
    
    lat_origin = float(sys.argv[1])
    lng_origin = float(sys.argv[2])
    lat_dest = float(sys.argv[3])
    lng_dest = float(sys.argv[4])
    mode = sys.argv[5] if len(sys.argv) > 5 else 'hybrid'
    route_id = 'pipeline-demo'
    
    print("\n" + "="*80)
    print("QUANTUM ORION - FULL PIPELINE EXECUTION")
    print("="*80)
    print(f"Route ID: {route_id}")
    print(f"Origin: ({lat_origin}, {lng_origin})")
    print(f"Destination: ({lat_dest}, {lng_dest})")
    print(f"Mode: {mode}")
    
    # Execute pipeline
    cpp_output = run_cpp(route_id, lat_origin, lng_origin, lat_dest, lng_dest, mode)
    ml_output = run_ml(route_id, cpp_output)
    quantum_output = run_quantum(route_id, cpp_output, ml_output, mode)
    
    # Final summary
    print("\n" + "="*80)
    print("PIPELINE SUMMARY")
    print("="*80)
    print(f"Route ID: {route_id}")
    print(f"\nCPP Stage:")
    print(f"  - Distance: {cpp_output['cpp']['distance_meters']:.2f} m")
    print(f"  - Travel Time: {cpp_output['cpp']['travel_time_seconds']:.2f} s")
    print(f"  - Graph Nodes: {cpp_output['cpp']['graph_nodes']}")
    print(f"  - Graph Edges: {cpp_output['cpp']['graph_edges']}")
    print(f"  - Cost: {cpp_output['cpp']['cost']:.4f}")
    
    print(f"\nML Stage:")
    print(f"  - Congestion Score: {ml_output['congestion_score']:.4f}")
    print(f"  - Avg Speed KPH: {ml_output['average_speed_kph']:.2f}")
    print(f"  - Estimated Delay: {ml_output['estimated_delay_minutes']:.2f} min")
    
    print(f"\nQuantum Stage:")
    print(f"  - Backend: {quantum_output['backend']}")
    print(f"  - Score: {quantum_output['score']:.4f}")
    print(f"  - QUBO Variables: {quantum_output['qubo_variables']}")
    print(f"  - Ising Energy: {quantum_output['ising_energy']:.4f}")
    
    print("\n" + "="*80)
    print("PIPELINE COMPLETE")
    print("="*80)


if __name__ == '__main__':
    main()
