#pragma once

#include <cstddef>
#include <string>
#include <unordered_map>
#include <utility>
#include <vector>

namespace quantum_orion {

struct Edge {
    std::string from;
    std::string to;
    double distanceMeters{};
    double travelTimeSeconds{};
};

class Graph {
public:
    void addNode(const std::string& nodeId);
    void addEdge(const std::string& from, const std::string& to, double distanceMeters, double travelTimeSeconds);

    [[nodiscard]] bool hasNode(const std::string& nodeId) const;
    [[nodiscard]] const std::vector<std::string>& nodes() const;
    [[nodiscard]] const std::vector<Edge>& edgesFrom(const std::string& nodeId) const;
    [[nodiscard]] std::size_t nodeCount() const;
    [[nodiscard]] std::size_t edgeCount() const;

private:
    std::vector<std::string> nodes_;
    std::unordered_map<std::string, std::vector<Edge>> adjacency_;
};

}  // namespace quantum_orion
