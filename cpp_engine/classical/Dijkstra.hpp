#pragma once

#include <string>
#include <vector>

#include "../graph/Graph.hpp"

namespace quantum_orion {

class Dijkstra {
public:
    [[nodiscard]] std::vector<std::string> shortestPath(const Graph& graph, const std::string& source, const std::string& destination) const;
};

}  // namespace quantum_orion
