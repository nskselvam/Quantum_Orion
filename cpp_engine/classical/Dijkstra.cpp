#include "Dijkstra.hpp"

#include <algorithm>
#include <limits>
#include <queue>
#include <unordered_map>

namespace {

struct SearchState {
    double cost;
    std::string node;

    bool operator>(const SearchState& other) const {
        return cost > other.cost;
    }
};

std::vector<std::string> reconstructPath(
    const std::unordered_map<std::string, std::string>& previous,
    const std::string& source,
    const std::string& destination
) {
    std::vector<std::string> path;
    auto current = destination;

    while (true) {
        path.push_back(current);
        if (current == source) {
            break;
        }

        const auto it = previous.find(current);
        if (it == previous.end()) {
            return {};
        }

        current = it->second;
    }

    std::reverse(path.begin(), path.end());
    return path;
}

}  // namespace

namespace quantum_orion {

std::vector<std::string> Dijkstra::shortestPath(const Graph& graph, const std::string& source, const std::string& destination) const {
    if (!graph.hasNode(source) || !graph.hasNode(destination)) {
        return {};
    }

    std::priority_queue<SearchState, std::vector<SearchState>, std::greater<SearchState>> frontier;
    std::unordered_map<std::string, double> bestCost;
    std::unordered_map<std::string, std::string> previous;

    frontier.push({0.0, source});
    bestCost[source] = 0.0;

    while (!frontier.empty()) {
        const auto current = frontier.top();
        frontier.pop();

        if (current.node == destination) {
            return reconstructPath(previous, source, destination);
        }

        const auto& edges = graph.edgesFrom(current.node);
        for (const auto& edge : edges) {
            const double nextCost = current.cost + edge.travelTimeSeconds;
            const auto bestIt = bestCost.find(edge.to);

            if (bestIt != bestCost.end() && nextCost >= bestIt->second) {
                continue;
            }

            bestCost[edge.to] = nextCost;
            previous[edge.to] = current.node;
            frontier.push({nextCost, edge.to});
        }
    }

    return {};
}

}  // namespace quantum_orion
