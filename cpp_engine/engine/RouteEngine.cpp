#include "RouteEngine.hpp"

#include <algorithm>

namespace {

quantum_orion::RouteSolution makeEmptySolution(const std::string& source, const std::string& destination, double congestionLevel) {
    quantum_orion::TrafficModel trafficModel;
    quantum_orion::QUBOGenerator quboGenerator;

    const double trafficMultiplier = trafficModel.predictMultiplier(congestionLevel);
    return quantum_orion::RouteSolution{
        source,
        destination,
        {},
        {},
        0.0,
        0.0,
        congestionLevel,
        trafficMultiplier,
        0.0,
        quboGenerator.build(4),
    };
}

std::pair<double, double> computePathMetrics(const quantum_orion::Graph& graph, const std::vector<std::string>& path) {
    double distanceMeters = 0.0;
    double travelTimeSeconds = 0.0;

    if (path.size() < 2) {
        return {distanceMeters, travelTimeSeconds};
    }

    for (std::size_t index = 0; index + 1 < path.size(); ++index) {
        const auto& outgoingEdges = graph.edgesFrom(path[index]);
        const auto edgeIt = std::find_if(
            outgoingEdges.begin(),
            outgoingEdges.end(),
            [&](const quantum_orion::Edge& edge) {
                return edge.to == path[index + 1];
            }
        );

        if (edgeIt == outgoingEdges.end()) {
            continue;
        }

        distanceMeters += edgeIt->distanceMeters;
        travelTimeSeconds += edgeIt->travelTimeSeconds;
    }

    return {distanceMeters, travelTimeSeconds};
}

}  // namespace

namespace quantum_orion {

RouteSolution RouteEngine::solve(const Graph& graph, const std::string& source, const std::string& destination, double congestionLevel) const {
    if (!graph.hasNode(source) || !graph.hasNode(destination)) {
        return makeEmptySolution(source, destination, congestionLevel);
    }

    const Dijkstra dijkstra;
    const CandidateRoutes candidateRoutes;
    const TrafficModel trafficModel;
    const CostFunction costFunction;
    const QUBOGenerator quboGenerator;

    const auto path = dijkstra.shortestPath(graph, source, destination);
    if (path.empty()) {
        return makeEmptySolution(source, destination, congestionLevel);
    }

    const auto [distanceMeters, travelTimeSeconds] = computePathMetrics(graph, path);
    const double trafficMultiplier = trafficModel.predictMultiplier(congestionLevel);

    return RouteSolution{
        source,
        destination,
        path,
        candidateRoutes.generate(graph, source, destination),
        distanceMeters,
        travelTimeSeconds,
        congestionLevel,
        trafficMultiplier,
        costFunction.compute(distanceMeters, travelTimeSeconds, trafficMultiplier),
        quboGenerator.build(std::max<std::size_t>(path.size() * 2, 4)),
    };
}

}  // namespace quantum_orion