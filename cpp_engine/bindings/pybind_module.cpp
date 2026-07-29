#include <string>
#include <vector>

#include "../classical/Dijkstra.hpp"
#include "../costs/CostFunction.hpp"
#include "../graph/Graph.hpp"
#include "../qubo/QUBOGenerator.hpp"
#include "../routing/CandidateRoutes.hpp"
#include "../traffic/TrafficModel.hpp"

namespace quantum_orion {

std::string engineVersion() {
    return "Quantum Orion C++ Engine v2";
}

Graph buildDemoGraph() {
    Graph graph;
    graph.addEdge("source", "mid_a", 2200.0, 180.0);
    graph.addEdge("mid_a", "destination", 1800.0, 150.0);
    graph.addEdge("source", "mid_b", 2500.0, 165.0);
    graph.addEdge("mid_b", "destination", 1400.0, 130.0);
    graph.addEdge("mid_a", "mid_b", 900.0, 75.0);
    return graph;
}

struct EngineSummary {
    std::string version;
    std::vector<CandidateRoute> routes;
    double trafficMultiplier{};
    double cost{};
    QUBOGenerator::Matrix qubo;
};

EngineSummary solveDemoRoute() {
    const Graph graph = buildDemoGraph();
    const CandidateRoutes candidateRoutes;
    const auto routes = candidateRoutes.generate(graph, "source", "destination");

    const double congestionLevel = routes.empty() ? 0.2 : 0.35;
    const TrafficModel trafficModel;
    const CostFunction costFunction;
    const QUBOGenerator quboGenerator;

    double distanceMeters = 0.0;
    double travelTimeSeconds = 0.0;
    if (!routes.empty()) {
        distanceMeters = routes.front().distanceMeters;
        travelTimeSeconds = routes.front().travelTimeSeconds;
    }

    const double trafficMultiplier = trafficModel.predictMultiplier(congestionLevel);

    return EngineSummary{
        engineVersion(),
        routes,
        trafficMultiplier,
        costFunction.compute(distanceMeters, travelTimeSeconds, trafficMultiplier),
        quboGenerator.build(routes.empty() ? 4 : routes.front().nodes.size() * 2),
    };
}

}  // namespace quantum_orion
