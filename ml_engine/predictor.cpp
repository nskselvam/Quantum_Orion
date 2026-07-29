#include "predictor.hpp"

#include "inference/RouteInference.hpp"

namespace quantum_orion {

double TrafficPredictor::predictDelayFactor(const std::vector<double>& features) const {
    if (features.empty()) {
        return 1.0;
    }

    double sum = 0.0;
    for (double value : features) {
        sum += value;
    }

    const double average = sum / static_cast<double>(features.size());
    return 1.0 + (average * 0.25);
}

[[nodiscard]] std::string predictorVersion() {
    return "Quantum Orion ML Engine (C++)";
}

TrafficPrediction predictTraffic(const TrafficPredictionInput& input) {
    return inferTrafficFromEnvironment(input);
}

}  // namespace quantum_orion
