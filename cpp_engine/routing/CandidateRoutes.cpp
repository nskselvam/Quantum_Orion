#include "CandidateRoutes.hpp"

#include <algorithm>
#include <unordered_set>

#include "../classical/AStar.hpp"
#include "../classical/Dijkstra.hpp"
#include "../costs/CostFunction.hpp"
#include "../traffic/TrafficModel.hpp"

namespace {

struct RouteMetrics {
    double distanceMeters{};
    double travelTimeSeconds{};
};

RouteMetrics computeMetrics(const quantum_orion::Graph& graph, const std::vector<std::string>& nodes) {
    RouteMetrics metrics;

    if (nodes.size() < 2) {
        return metrics;
    }

    for (std::size_t index = 0; index + 1 < nodes.size(); ++index) {
        const auto& outgoingEdges = graph.edgesFrom(nodes[index]);
        const auto edgeIt = std::find_if(
            outgoingEdges.begin(),
            outgoingEdges.end(),
            [&](const quantum_orion::Edge& edge) {
                return edge.to == nodes[index + 1];
            }
        );

        if (edgeIt == outgoingEdges.end()) {
            continue;
        }

        metrics.distanceMeters += edgeIt->distanceMeters;
        metrics.travelTimeSeconds += edgeIt->travelTimeSeconds;
    }

    return metrics;
}

void appendCandidate(
    std::vector<quantum_orion::CandidateRoute>& routes,
    const quantum_orion::Graph& graph,
    const std::vector<std::string>& nodes,
    double congestionLevel
) {
    if (nodes.size() < 2) {
        return;
    }

    const auto metrics = computeMetrics(graph, nodes);
    if (metrics.distanceMeters <= 0.0 || metrics.travelTimeSeconds <= 0.0) {
        return;
    }

    const quantum_orion::TrafficModel trafficModel;
    const quantum_orion::CostFunction costFunction;
    const double trafficMultiplier = trafficModel.predictMultiplier(congestionLevel);

    routes.push_back(quantum_orion::CandidateRoute{
        nodes,
        metrics.distanceMeters,
        metrics.travelTimeSeconds,
        costFunction.compute(metrics.distanceMeters, metrics.travelTimeSeconds, trafficMultiplier),
    });
}

}  // namespace

namespace quantum_orion {

std::vector<CandidateRoute> CandidateRoutes::generate(const Graph& graph, const std::string& source, const std::string& destination) const {
    std::vector<CandidateRoute> routes;

    if (!graph.hasNode(source) || !graph.hasNode(destination)) {
        return routes;
    }

    const Dijkstra dijkstra;
    const AStar aStar;
    const auto dijkstraPath = dijkstra.shortestPath(graph, source, destination);
    const auto aStarPath = aStar.shortestPath(graph, source, destination);

    appendCandidate(routes, graph, dijkstraPath, 0.35);

    if (aStarPath != dijkstraPath) {
        appendCandidate(routes, graph, aStarPath, 0.30);
    }

    const auto sourceEdges = graph.edgesFrom(source);
    for (const auto& edge : sourceEdges) {
        if (edge.to == destination) {
            continue;
        }

        const auto tailPath = dijkstra.shortestPath(graph, edge.to, destination);
        if (tailPath.size() < 2) {
            continue;
        }

        std::vector<std::string> detourPath;
        detourPath.push_back(source);
        detourPath.push_back(edge.to);
        detourPath.insert(detourPath.end(), tailPath.begin() + 1, tailPath.end());

        appendCandidate(routes, graph, detourPath, 0.50);
        break;
    }

    std::unordered_set<std::string> uniquePaths;
    routes.erase(
        std::remove_if(
            routes.begin(),
            routes.end(),
            [&](const CandidateRoute& route) {
                std::string key;
                for (const auto& node : route.nodes) {
                    key += node;
                    key.push_back('>');
                }

                if (uniquePaths.find(key) != uniquePaths.end()) {
                    return true;
                }

                uniquePaths.insert(key);
                return false;
            }
        ),
        routes.end()
    );

    return routes;
}

}  // namespace quantum_orion
