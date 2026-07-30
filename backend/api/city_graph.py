from __future__ import annotations

import heapq
import json
import math
import os
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any


DEFAULT_CITY_GRAPH_PATH = Path(__file__).resolve().parents[1] / 'traffic_os' / 'chennai_city_graph.json'


@dataclass
class CityGraphMetadata:
    name: str
    node_count: int
    edge_count: int
    source: str


@dataclass
class GraphEdge:
    target: str
    distance_meters: float
    travel_time_seconds: float


@dataclass
class CityGraph:
    nodes: dict[str, dict[str, float]] = field(default_factory=dict)
    adjacency: dict[str, list[GraphEdge]] = field(default_factory=dict)

    def add_node(self, node_id: str, latitude: float, longitude: float) -> None:
        self.nodes[node_id] = {'latitude': float(latitude), 'longitude': float(longitude)}
        self.adjacency.setdefault(node_id, [])

    def add_edge(self, source: str, target: str, distance_meters: float, travel_time_seconds: float) -> None:
        if source not in self.nodes or target not in self.nodes:
            return
        self.adjacency[source].append(
            GraphEdge(
                target=target,
                distance_meters=float(distance_meters),
                travel_time_seconds=float(travel_time_seconds),
            )
        )

    def number_of_nodes(self) -> int:
        return len(self.nodes)

    def number_of_edges(self) -> int:
        return sum(len(edges) for edges in self.adjacency.values())


def _haversine_meters(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    earth_radius = 6_371_000.0
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    d_phi = math.radians(lat2 - lat1)
    d_lambda = math.radians(lon2 - lon1)

    a = math.sin(d_phi / 2.0) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(d_lambda / 2.0) ** 2
    c = 2.0 * math.atan2(math.sqrt(a), math.sqrt(max(0.0, 1.0 - a)))
    return earth_radius * c


def _generate_city_grid(graph_doc: dict[str, Any]) -> CityGraph:
    rows = int(graph_doc.get('rows', 18))
    cols = int(graph_doc.get('cols', 18))
    lat0 = float(graph_doc.get('origin', {}).get('latitude', 13.0670))
    lon0 = float(graph_doc.get('origin', {}).get('longitude', 80.2580))
    lat_step = float(graph_doc.get('lat_step', 0.0011))
    lon_step = float(graph_doc.get('lon_step', 0.0012))
    base_speed_kph = float(graph_doc.get('speed_kph', 34.0))
    arterial_every = max(2, int(graph_doc.get('arterial_every', 4)))

    graph = CityGraph()

    def node_id(r: int, c: int) -> str:
        return f'N{r:02d}_{c:02d}'

    for r in range(rows):
        for c in range(cols):
            graph.add_node(node_id(r, c), lat0 + (r * lat_step), lon0 + (c * lon_step))

    def connect(a: str, b: str, speed_multiplier: float = 1.0) -> None:
        node_a = graph.nodes[a]
        node_b = graph.nodes[b]
        distance = _haversine_meters(node_a['latitude'], node_a['longitude'], node_b['latitude'], node_b['longitude'])
        speed_kph = max(12.0, base_speed_kph * speed_multiplier)
        speed_mps = speed_kph * 1000.0 / 3600.0
        travel_time = distance / speed_mps if speed_mps > 0 else 1.0
        graph.add_edge(a, b, distance, travel_time)

    for r in range(rows):
        for c in range(cols):
            current = node_id(r, c)
            if c + 1 < cols:
                right = node_id(r, c + 1)
                row_multiplier = 1.25 if r % arterial_every == 0 else 1.0
                connect(current, right, row_multiplier)
                connect(right, current, row_multiplier)
            if r + 1 < rows:
                down = node_id(r + 1, c)
                col_multiplier = 1.22 if c % arterial_every == 0 else 1.0
                connect(current, down, col_multiplier)
                connect(down, current, col_multiplier)

            if r + 1 < rows and c + 1 < cols and (r + c) % 5 == 0:
                diagonal = node_id(r + 1, c + 1)
                connect(current, diagonal, 0.95)
                connect(diagonal, current, 0.95)

    return graph


def _graph_from_explicit_doc(graph_doc: dict[str, Any]) -> CityGraph:
    graph = CityGraph()

    nodes = graph_doc.get('nodes', [])
    edges = graph_doc.get('edges', [])
    default_speed_kph = float(graph_doc.get('default_speed_kph', 32.0))

    for node in nodes:
        graph.add_node(str(node['id']), float(node['latitude']), float(node['longitude']))

    for edge in edges:
        source = str(edge['from'])
        target = str(edge['to'])
        if source not in graph.nodes or target not in graph.nodes:
            continue

        source_data = graph.nodes[source]
        target_data = graph.nodes[target]
        distance = float(
            edge.get(
                'distance_meters',
                _haversine_meters(
                    source_data['latitude'],
                    source_data['longitude'],
                    target_data['latitude'],
                    target_data['longitude'],
                ),
            )
        )

        speed_kph = float(edge.get('speed_kph', default_speed_kph))
        speed_mps = max(1.0, speed_kph * 1000.0 / 3600.0)
        travel_time = float(edge.get('travel_time_seconds', distance / speed_mps))
        graph.add_edge(source, target, distance, travel_time)

    return graph


def load_city_graph(graph_path: str | os.PathLike[str] | None = None) -> tuple[CityGraph, CityGraphMetadata]:
    resolved_path = Path(graph_path or os.getenv('QUANTUM_ORION_CITY_GRAPH_FILE', str(DEFAULT_CITY_GRAPH_PATH)))
    if not resolved_path.exists():
        raise FileNotFoundError(f'City graph file not found at {resolved_path}')

    graph_doc = json.loads(resolved_path.read_text())
    if graph_doc.get('type') == 'city_grid':
        graph = _generate_city_grid(graph_doc)
    else:
        graph = _graph_from_explicit_doc(graph_doc)

    if graph.number_of_nodes() < 16 or graph.number_of_edges() < 24:
        raise ValueError('City graph ingestion produced too few nodes/edges for city-scale routing.')

    metadata = CityGraphMetadata(
        name=str(graph_doc.get('name', 'Unnamed City Graph')),
        node_count=graph.number_of_nodes(),
        edge_count=graph.number_of_edges(),
        source=str(resolved_path),
    )
    return graph, metadata


def nearest_node(graph: CityGraph, latitude: float, longitude: float) -> str:
    best_node = ''
    best_distance = float('inf')

    for node_id, data in graph.nodes.items():
        distance = _haversine_meters(latitude, longitude, data['latitude'], data['longitude'])
        if distance < best_distance:
            best_distance = distance
            best_node = str(node_id)

    if not best_node:
        raise ValueError('Unable to find nearest node in city graph.')

    return best_node


def _k_shortest_simple_paths(
    graph: CityGraph,
    source: str,
    target: str,
    *,
    max_paths: int,
    max_expansions: int = 250000,
) -> list[list[str]]:
    if source not in graph.nodes or target not in graph.nodes:
        return []

    paths: list[list[str]] = []
    queue: list[tuple[float, list[str], frozenset[str]]] = [(0.0, [source], frozenset({source}))]
    expansions = 0

    while queue and len(paths) < max_paths and expansions < max_expansions:
        cost, path, visited = heapq.heappop(queue)
        expansions += 1
        current = path[-1]

        if current == target:
            paths.append(path)
            continue

        for edge in graph.adjacency.get(current, []):
            if edge.target in visited:
                continue
            next_path = path + [edge.target]
            next_visited = visited | {edge.target}
            heapq.heappush(queue, (cost + edge.travel_time_seconds, next_path, next_visited))

    return paths


def _path_metrics(graph: CityGraph, path: list[str]) -> tuple[float, float]:
    distance = 0.0
    duration = 0.0

    edge_lookup: dict[tuple[str, str], GraphEdge] = {}
    for source, outgoing in graph.adjacency.items():
        for edge in outgoing:
            edge_lookup[(source, edge.target)] = edge

    for index in range(len(path) - 1):
        edge = edge_lookup.get((path[index], path[index + 1]))
        if edge is None:
            continue
        distance += edge.distance_meters
        duration += edge.travel_time_seconds

    return distance, duration


def _path_coordinates(graph: CityGraph, path: list[str]) -> list[dict[str, float]]:
    coordinates: list[dict[str, float]] = []
    for node in path:
        node_data = graph.nodes[node]
        coordinates.append({'latitude': float(node_data['latitude']), 'longitude': float(node_data['longitude'])})
    return coordinates


def _compute_overlap_scores(candidates: list[dict[str, Any]]) -> None:
    node_sets = [set(str(node) for node in route.get('nodes', [])) for route in candidates]

    for index, route in enumerate(candidates):
        base = node_sets[index]
        if not base:
            route['overlap_score'] = 0.15
            continue

        overlap_total = 0.0
        overlap_count = 0
        for peer_index, peer in enumerate(node_sets):
            if peer_index == index or not peer:
                continue
            union = len(base | peer)
            if union == 0:
                continue
            overlap_total += len(base & peer) / union
            overlap_count += 1

        route['overlap_score'] = round(overlap_total / overlap_count if overlap_count else 0.1, 4)


def build_route_candidates(
    graph: CityGraph,
    origin: dict[str, float],
    destination: dict[str, float],
    max_routes: int = 5,
) -> dict[str, Any]:
    source = nearest_node(graph, float(origin['latitude']), float(origin['longitude']))
    target = nearest_node(graph, float(destination['latitude']), float(destination['longitude']))

    if source == target:
        raise ValueError('Origin and destination map to the same graph node; choose a wider route span.')

    route_paths = _k_shortest_simple_paths(graph, source, target, max_paths=max(2, max_routes))

    candidates: list[dict[str, Any]] = []
    for index, path in enumerate(route_paths):
        distance_m, duration_s = _path_metrics(graph, path)
        candidates.append(
            {
                'id': f'city-route-{index + 1}',
                'route_id': f'city-route-{index + 1}',
                'nodes': path,
                'distance_meters': round(distance_m, 2),
                'duration_seconds': round(duration_s, 2),
                'coordinates': _path_coordinates(graph, path),
            }
        )

    if len(candidates) < 2:
        raise ValueError('Insufficient candidate routes from city graph. Try another O/D pair.')

    _compute_overlap_scores(candidates)

    return {
        'source_node': source,
        'target_node': target,
        'candidates': candidates,
    }
