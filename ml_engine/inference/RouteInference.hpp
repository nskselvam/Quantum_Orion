#pragma once

#include <cstdlib>

#include "FeatureVector.hpp"
#include "../models/ModelFactory.hpp"

namespace quantum_orion {

inline AlgorithmKind resolveAlgorithmFromEnvironment() {
    const char* configuredAlgorithm = std::getenv("QUANTUM_ORION_ML_ALGORITHM");
    if (!configuredAlgorithm) {
        return AlgorithmKind::Hybrid;
    }

    return algorithmKindFromString(configuredAlgorithm);
}

inline TrafficPrediction inferTraffic(const TrafficPredictionInput& input, AlgorithmKind algorithm = AlgorithmKind::Hybrid) {
    auto model = createTrafficModel(algorithm);
    const auto features = buildFeatureVector(input);
    auto prediction = model->predict(features);
    prediction.routeId = input.routeId;
    return prediction;
}

inline TrafficPrediction inferTrafficFromEnvironment(const TrafficPredictionInput& input) {
    return inferTraffic(input, resolveAlgorithmFromEnvironment());
}

}  // namespace quantum_orion