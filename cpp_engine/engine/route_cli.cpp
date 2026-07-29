#include "RouteEngine.hpp"

#include <algorithm>
#include <cmath>
#include <iomanip>
#include <iostream>
#include <sstream>
#include <string>
#include <utility>

namespace {

struct Coordinate {
    double latitude{};
    double longitude{};
};

double toDouble(const char* value) {
    return std::stod(value ? value : "0");
}

std::string escapeJson(std::string value) {
    std::string escaped;
    escaped.reserve(value.size() + 8);

    for (char ch : value) {
        switch (ch) {
            case '\\':
                escaped += "\\\\";
                break;
            case '"':
                escaped += "\\\"";
                break;
            case '\n':
                escaped += "\\n";
                break;
            case '\r':
                escaped += "\\r";
                break;
            case '\t':
                escaped += "\\t";
                break;
            default:
                escaped.push_back(ch);
                break;
        }
    }

    return escaped;
}

std::string formatDouble(double value, int precision = 6) {
    std::ostringstream stream;
    stream << std::fixed << std::setprecision(precision) << value;
    return stream.str();
}

double haversineMeters(const Coordinate& origin, const Coordinate& destination) {
    constexpr double earthRadiusMeters = 6371000.0;
    const double latitudeDelta = (destination.latitude - origin.latitude) * M_PI / 180.0;
    const double longitudeDelta = (destination.longitude - origin.longitude) * M_PI / 180.0;
    const double originLatitude = origin.latitude * M_PI / 180.0;
    const double destinationLatitude = destination.latitude * M_PI / 180.0;

    const double haversine = std::pow(std::sin(latitudeDelta / 2.0), 2) +
        std::cos(originLatitude) * std::cos(destinationLatitude) * std::pow(std::sin(longitudeDelta / 2.0), 2);

    return 2.0 * earthRadiusMeters * std::asin(std::sqrt(haversine));
}

double interpolate(double start, double end, double factor) {
    return start + ((end - start) * factor);
}

std::pair<quantum_orion::Graph, std::vector<std::string>> buildGraph(const Coordinate& origin, const Coordinate& destination, double congestionLevel) {
    const double totalDistance = haversineMeters(origin, destination);
    const double speedKph = std::clamp(70.0 - (congestionLevel * 30.0), 18.0, 72.0);
    const double speedMetersPerSecond = (speedKph * 1000.0) / 3600.0;

    quantum_orion::Graph graph;
    graph.addEdge("source", "mid_a", totalDistance * 0.45, (totalDistance * 0.45) / speedMetersPerSecond);
    graph.addEdge("mid_a", "destination", totalDistance * 0.55, (totalDistance * 0.55) / speedMetersPerSecond);
    graph.addEdge("source", "mid_b", totalDistance * 0.60, (totalDistance * 0.60) / (speedMetersPerSecond * 0.92));
    graph.addEdge("mid_b", "destination", totalDistance * 0.40, (totalDistance * 0.40) / (speedMetersPerSecond * 0.95));
    graph.addEdge("mid_a", "mid_b", totalDistance * 0.18, (totalDistance * 0.18) / (speedMetersPerSecond * 0.85));

    return {graph, {"source", "mid_a", "mid_b", "destination"}};
}

std::string coordinateJson(const Coordinate& coordinate) {
    return "{\"latitude\":" + formatDouble(coordinate.latitude, 6) +
           ",\"longitude\":" + formatDouble(coordinate.longitude, 6) + "}";
}

Coordinate midCoordinate(const Coordinate& origin, const Coordinate& destination, double factor, double latitudeOffset = 0.0, double longitudeOffset = 0.0) {
    return Coordinate{
        interpolate(origin.latitude, destination.latitude, factor) + latitudeOffset,
        interpolate(origin.longitude, destination.longitude, factor) + longitudeOffset,
    };
}

std::string nodesJson(const std::vector<std::string>& nodes) {
    std::ostringstream stream;
    stream << '[';
    for (std::size_t index = 0; index < nodes.size(); ++index) {
        if (index > 0) {
            stream << ',';
        }
        stream << '"' << escapeJson(nodes[index]) << '"';
    }
    stream << ']';
    return stream.str();
}

std::string candidateJson(const quantum_orion::CandidateRoute& candidate) {
    std::ostringstream stream;
    stream << '{';
    stream << "\"nodes\":" << nodesJson(candidate.nodes) << ',';
    stream << "\"distance_meters\":" << formatDouble(candidate.distanceMeters, 2) << ',';
    stream << "\"travel_time_seconds\":" << formatDouble(candidate.travelTimeSeconds, 2) << ',';
    stream << "\"score\":" << formatDouble(candidate.score, 4);
    stream << '}';
    return stream.str();
}

std::string candidatesJson(const std::vector<quantum_orion::CandidateRoute>& candidates) {
    std::ostringstream stream;
    stream << '[';
    for (std::size_t index = 0; index < candidates.size(); ++index) {
        if (index > 0) {
            stream << ',';
        }
        stream << candidateJson(candidates[index]);
    }
    stream << ']';
    return stream.str();
}

std::string coordinatesJson(const Coordinate& origin, const Coordinate& destination, const std::vector<std::string>& path) {
    const Coordinate midA = midCoordinate(origin, destination, 0.35, 0.004, -0.002);
    const Coordinate midB = midCoordinate(origin, destination, 0.65, -0.002, 0.004);

    std::ostringstream stream;
    stream << '[';
    for (std::size_t index = 0; index < path.size(); ++index) {
        if (index > 0) {
            stream << ',';
        }

        const auto& node = path[index];
        if (node == "source") {
            stream << coordinateJson(origin);
        } else if (node == "mid_a") {
            stream << coordinateJson(midA);
        } else if (node == "mid_b") {
            stream << coordinateJson(midB);
        } else {
            stream << coordinateJson(destination);
        }
    }
    stream << ']';
    return stream.str();
}

}  // namespace

int main(int argc, char* argv[]) {
    if (argc < 11) {
        std::cerr << "Usage: quantum_orion_route_cli <route_id> <source_label> <destination_label> <origin_lat> <origin_lng> <destination_lat> <destination_lng> <profile> <congestion_level> <route_mode>" << std::endl;
        return 1;
    }

    const std::string routeId = argv[1];
    const std::string sourceLabel = argv[2];
    const std::string destinationLabel = argv[3];
    const Coordinate origin{toDouble(argv[4]), toDouble(argv[5])};
    const Coordinate destination{toDouble(argv[6]), toDouble(argv[7])};
    const std::string profile = argv[8];
    const double congestionLevel = toDouble(argv[9]);
    (void)argv[10];

    auto [graph, _] = buildGraph(origin, destination, congestionLevel);
    quantum_orion::RouteEngine engine;
    const auto solution = engine.solve(graph, "source", "destination", congestionLevel);

    const std::vector<std::string> path = solution.path.empty() ? std::vector<std::string>{"source", "mid_a", "destination"} : solution.path;
    const std::string coordinates = coordinatesJson(origin, destination, path);

    std::ostringstream stream;
    stream << '{';
    stream << "\"route_id\":\"" << escapeJson(routeId) << "\",";
    stream << "\"source_label\":\"" << escapeJson(sourceLabel) << "\",";
    stream << "\"destination_label\":\"" << escapeJson(destinationLabel) << "\",";
    stream << "\"profile\":\"" << escapeJson(profile) << "\",";
    stream << "\"coordinates\":" << coordinates << ',';
    stream << "\"cpp\":{";
    stream << "\"graph_nodes\":" << graph.nodeCount() << ',';
    stream << "\"graph_edges\":" << graph.edgeCount() << ',';
    stream << "\"qubo_size\":" << solution.qubo.size() << ',';
    stream << "\"distance_meters\":" << formatDouble(solution.distanceMeters, 2) << ',';
    stream << "\"travel_time_seconds\":" << formatDouble(solution.travelTimeSeconds, 2) << ',';
    stream << "\"traffic_multiplier\":" << formatDouble(solution.trafficMultiplier, 4) << ',';
    stream << "\"cost\":" << formatDouble(solution.cost, 4) << ',';
    stream << "\"path\":" << nodesJson(path) << ',';
    stream << "\"candidates\":" << candidatesJson(solution.candidates);
    stream << "}";
    stream << '}';

    std::cout << stream.str();
    return 0;
}