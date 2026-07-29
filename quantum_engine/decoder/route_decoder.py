from __future__ import annotations


def decode_route(bitstring: list[int], graph_nodes: int) -> list[str]:
    if graph_nodes <= 0:
        return []

    if not bitstring:
        return ['source', 'destination']

    active = sum(bitstring)
    midpoint_count = max(1, min(graph_nodes - 2, active if active > 0 else 1))

    path = ['source']
    for index in range(midpoint_count):
        path.append(f'qubo_mid_{index + 1}')
    path.append('destination')
    return path
