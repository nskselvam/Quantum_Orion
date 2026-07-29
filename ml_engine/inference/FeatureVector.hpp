#pragma once

#include <cstddef>
#include <vector>

#include "../predictor.hpp"

namespace quantum_orion {

struct FeatureVector {
    std::vector<double> values;
};

inline FeatureVector buildFeatureVector(const TrafficPredictionInput& input) {
    return FeatureVector{
        {
            input.distanceMeters / 1000.0,
            input.travelTimeSeconds / 3600.0,
            input.graphNodes,
            input.graphEdges,
            input.trafficMultiplierHint,
        },
    };
}

inline double featureValue(const FeatureVector& features, std::size_t index, double fallback = 0.0) {
    if (index >= features.values.size()) {
        return fallback;
    }

    return features.values[index];
}

}  // namespace quantum_orion