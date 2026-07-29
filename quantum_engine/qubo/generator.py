from __future__ import annotations

from .model import QuboModel, QuboProblem


def build_qubo(problem: QuboProblem) -> QuboModel:
    variables = max(4, int(problem.graph_nodes * 2))
    matrix = [[0.0 for _ in range(variables)] for _ in range(variables)]

    distance_factor = problem.distance_meters / 1000.0
    time_factor = problem.travel_time_seconds / 60.0
    congestion_factor = max(0.0, min(1.0, problem.congestion_score))
    traffic_factor = max(1.0, problem.traffic_multiplier)

    for row in range(variables):
        diagonal_base = 1.0 + (row / float(variables + 1))
        matrix[row][row] = diagonal_base + (distance_factor * 0.002) + (time_factor * 0.004) + (congestion_factor * 0.25)

        for column in range(row + 1, variables):
            separation = column - row
            coupling = 0.02 * traffic_factor
            if separation == 1:
                coupling += 0.08
            elif separation == 2:
                coupling += 0.04

            matrix[row][column] = coupling
            matrix[column][row] = coupling

    offset = (distance_factor * 0.1) + (time_factor * 0.05) + (congestion_factor * 2.5)
    return QuboModel(variables=variables, matrix=matrix, offset=offset)
