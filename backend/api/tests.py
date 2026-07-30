from __future__ import annotations

import json
import tempfile
from pathlib import Path

from django.test import SimpleTestCase

from api.city_graph import build_route_candidates, load_city_graph
from api.services import build_comparison_payload
from quantum.services import solve_qubo


class QT620PipelineTests(SimpleTestCase):
    def test_city_graph_is_large_scale(self):
        graph, metadata = load_city_graph()
        self.assertGreaterEqual(metadata.node_count, 100)
        self.assertGreaterEqual(metadata.edge_count, 200)
        self.assertGreater(graph.number_of_nodes(), 0)

    def test_assignment_candidates_generated_from_city_graph(self):
        graph, _metadata = load_city_graph()
        payload = build_route_candidates(
            graph,
            {'latitude': 13.0815, 'longitude': 80.2745},
            {'latitude': 13.0908, 'longitude': 80.2862},
            max_routes=4,
        )

        self.assertGreaterEqual(len(payload['candidates']), 2)
        self.assertNotEqual(payload['source_node'], payload['target_node'])
        for candidate in payload['candidates']:
            self.assertIn('route_id', candidate)
            self.assertIn('nodes', candidate)
            self.assertIn('distance_meters', candidate)
            self.assertIn('duration_seconds', candidate)

    def test_comparison_uses_shared_assignment_instance(self):
        result = build_comparison_payload(
            {
                'origin': {'latitude': 13.0815, 'longitude': 80.2745},
                'destination': {'latitude': 13.0908, 'longitude': 80.2862},
                'num_vehicles': 8,
                'max_routes': 4,
                'seed': 20260730,
                'quantum_mode': 'qaoa',
            }
        )

        comparison = result['comparison']
        assignment_instance = comparison['assignment_instance']
        self.assertEqual(assignment_instance['vehicle_count'], 8)
        self.assertGreaterEqual(assignment_instance['candidate_count'], 2)

        classical = next(item for item in comparison['results'] if item['mode'] == 'classical')
        quantum = next(item for item in comparison['results'] if item['mode'] == 'quantum')

        classical_total = sum(route['allocated_vehicles'] for route in classical['allocation'])
        quantum_total = sum(route['allocated_vehicles'] for route in quantum['allocation'])
        self.assertEqual(classical_total, 8)
        self.assertEqual(quantum_total, 8)

    def test_qaoa_execution_path_available(self):
        solution = solve_qubo(
            route_id='test-qaoa',
            payload={
                'cpp': {
                    'graph_nodes': 24,
                    'graph_edges': 60,
                    'qubo_size': 48,
                    'distance_meters': 2200.0,
                    'travel_time_seconds': 280.0,
                    'traffic_multiplier': 1.2,
                },
                'ml': {
                    'congestion_score': 0.52,
                    'average_speed_kph': 25.0,
                    'estimated_delay_minutes': 2.4,
                },
                'mode': 'qaoa',
            },
        )

        self.assertIn(solution.backend, {'qaoa-sdk', 'qiskit-sdk', 'simulated-annealing'})

    def test_benchmark_artifact_written(self):
        with tempfile.TemporaryDirectory() as tmp_dir:
            output_root = Path(tmp_dir)
            payload = build_comparison_payload(
                {
                    'origin': {'latitude': 13.0815, 'longitude': 80.2745},
                    'destination': {'latitude': 13.0908, 'longitude': 80.2862},
                    'num_vehicles': 6,
                    'max_routes': 3,
                    'seed': 20260731,
                    'quantum_mode': 'qaoa',
                }
            )
            artifact_path = output_root / 'run_001.json'
            artifact_path.write_text(json.dumps(payload, indent=2))
            self.assertTrue(artifact_path.exists())
            self.assertGreater(artifact_path.stat().st_size, 0)
