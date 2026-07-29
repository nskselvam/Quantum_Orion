#pragma once

#include <string>
#include <vector>

#include "../classical/Dijkstra.hpp"
#include "../costs/CostFunction.hpp"
#include "../graph/Graph.hpp"
#include "../qubo/QUBOGenerator.hpp"
#include "../routing/CandidateRoutes.hpp"
#include "../traffic/TrafficModel.hpp"

namespace quantum_orion {

struct RouteSolution {
    std::string source;
    std::string destination;
    std::vector<std::string> path;
    std::vector<CandidateRoute> candidates;
    double distanceMeters{};
    double travelTimeSeconds{};
    double congestionLevel{};
    double trafficMultiplier{};
    double cost{};
    QUBOGenerator::Matrix qubo;
};

class RouteEngine {
public:
    [[nodiscard]] RouteSolution solve(const Graph& graph, const std::string& source, const std::string& destination, double congestionLevel) const;
};

}  // namespace quantum_orion