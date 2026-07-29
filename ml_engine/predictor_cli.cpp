#include "predictor.hpp"

#include <cmath>
#include <iomanip>
#include <iostream>
#include <sstream>
#include <string>

namespace {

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

}  // namespace

int main(int argc, char* argv[]) {
    if (argc < 7) {
        std::cerr << "Usage: quantum_orion_ml_predictor <route_id> <distance_meters> <travel_time_seconds> <graph_nodes> <graph_edges> <traffic_multiplier_hint>" << std::endl;
        return 1;
    }

    quantum_orion::TrafficPredictionInput input;
    input.routeId = argv[1];
    input.distanceMeters = toDouble(argv[2]);
    input.travelTimeSeconds = toDouble(argv[3]);
    input.graphNodes = toDouble(argv[4]);
    input.graphEdges = toDouble(argv[5]);
    input.trafficMultiplierHint = toDouble(argv[6]);

    const auto prediction = quantum_orion::predictTraffic(input);

    std::ostringstream stream;
    stream << '{';
    stream << "\"route_id\":\"" << escapeJson(prediction.routeId) << "\",";
    stream << "\"congestion_score\":" << formatDouble(prediction.congestionScore, 4) << ',';
    stream << "\"average_speed_kph\":" << formatDouble(prediction.averageSpeedKph, 2) << ',';
    stream << "\"estimated_delay_minutes\":" << formatDouble(prediction.estimatedDelayMinutes, 2) << ',';
    stream << "\"route_score\":" << formatDouble(prediction.routeScore, 4) << ',';
    stream << "\"traffic_multiplier\":" << formatDouble(prediction.trafficMultiplier, 4) << ',';
    stream << "\"qubo_size\":" << prediction.quboSize;
    stream << '}';

    std::cout << stream.str();
    return 0;
}