#include "Graph.hpp"

#include <algorithm>

namespace quantum_orion {

void Graph::addNode(const std::string& nodeId) {
    if (hasNode(nodeId)) {
        return;
    }

    nodes_.push_back(nodeId);
    adjacency_.emplace(nodeId, std::vector<Edge>{});
}

void Graph::addEdge(const std::string& from, const std::string& to, double distanceMeters, double travelTimeSeconds) {
    addNode(from);
    addNode(to);

    adjacency_[from].push_back(Edge{from, to, distanceMeters, travelTimeSeconds});
}

bool Graph::hasNode(const std::string& nodeId) const {
    return adjacency_.find(nodeId) != adjacency_.end();
}

const std::vector<std::string>& Graph::nodes() const {
    return nodes_;
}

const std::vector<Edge>& Graph::edgesFrom(const std::string& nodeId) const {
    static const std::vector<Edge> emptyEdges;
    const auto it = adjacency_.find(nodeId);
    if (it == adjacency_.end()) {
        return emptyEdges;
    }

    return it->second;
}

std::size_t Graph::nodeCount() const {
    return nodes_.size();
}

std::size_t Graph::edgeCount() const {
    std::size_t count = 0;
    for (const auto& [nodeId, outgoingEdges] : adjacency_) {
        (void)nodeId;
        count += outgoingEdges.size();
    }
    return count;
}

}  // namespace quantum_orion
