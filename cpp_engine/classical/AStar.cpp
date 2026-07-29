#include "AStar.hpp"

#include <algorithm>
#include <cmath>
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

double heuristic(const std::string& node, const std::string& destination) {
    if (node == destination) {
        return 0.0;
    }

    return 1.0;
}

}  // namespace

namespace quantum_orion {

std::vector<std::string> AStar::shortestPath(const Graph& graph, const std::string& source, const std::string& destination) const {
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
            const double tentativeCost = bestCost[current.node] + edge.distanceMeters;
            const auto bestIt = bestCost.find(edge.to);

            if (bestIt != bestCost.end() && tentativeCost >= bestIt->second) {
                continue;
            }

            const double estimatedCost = tentativeCost + heuristic(edge.to, destination);
            bestCost[edge.to] = tentativeCost;
            previous[edge.to] = current.node;
            frontier.push({estimatedCost, edge.to});
        }
    }

    return {};
}

}  // namespace quantum_orion
