#pragma once

#include <string>
#include <vector>

#include "../graph/Graph.hpp"

namespace quantum_orion {

struct CandidateRoute {
    std::vector<std::string> nodes;
    double distanceMeters{};
    double travelTimeSeconds{};
    double score{};
};

class CandidateRoutes {
public:
    [[nodiscard]] std::vector<CandidateRoute> generate(const Graph& graph, const std::string& source, const std::string& destination) const;
};

}  // namespace quantum_orion
