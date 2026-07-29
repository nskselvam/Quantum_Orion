#pragma once

#include <cstddef>
#include <string>
#include <vector>

namespace quantum_orion {

class TrafficPredictor {
public:
    [[nodiscard]] double predictDelayFactor(const std::vector<double>& features) const;
};

struct TrafficPrediction {
    std::string routeId;
    double congestionScore{};
    double averageSpeedKph{};
    double estimatedDelayMinutes{};
    double routeScore{};
    double trafficMultiplier{};
    std::size_t quboSize{};
};

struct TrafficPredictionInput {
    std::string routeId;
    double distanceMeters{};
    double travelTimeSeconds{};
    double graphNodes{};
    double graphEdges{};
    double trafficMultiplierHint{};
};

[[nodiscard]] std::string predictorVersion();
[[nodiscard]] TrafficPrediction predictTraffic(const TrafficPredictionInput& input);

}  // namespace quantum_orion