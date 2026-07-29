#pragma once

#include <algorithm>
#include <cmath>
#include <vector>

#include "../inference/RouteInference.hpp"
#include "TrainingMetrics.hpp"
#include "TrainingSample.hpp"

namespace quantum_orion {

struct TrainedModelSummary {
    AlgorithmKind algorithm{AlgorithmKind::Hybrid};
    TrainingMetrics metrics;
    double calibrationBias{};
};

inline TrainedModelSummary trainModel(AlgorithmKind algorithm, const std::vector<TrainingSample>& samples) {
    TrainingMetrics metrics;
    double absoluteErrorSum = 0.0;
    double squaredErrorSum = 0.0;
    double calibrationBias = 0.0;

    for (const auto& sample : samples) {
        TrafficPredictionInput input;
        input.routeId = "training-sample";
        input.distanceMeters = featureValue(sample.features, 0) * 1000.0;
        input.travelTimeSeconds = featureValue(sample.features, 1) * 3600.0;
        input.graphNodes = featureValue(sample.features, 2, 2.0);
        input.graphEdges = featureValue(sample.features, 3, 1.0);
        input.trafficMultiplierHint = featureValue(sample.features, 4, 1.0);

        const auto prediction = inferTraffic(input, algorithm);
        const double error = sample.targetDelayMinutes - prediction.estimatedDelayMinutes;

        absoluteErrorSum += std::abs(error);
        squaredErrorSum += error * error;
        calibrationBias += error;
        ++metrics.sampleCount;
    }

    if (metrics.sampleCount > 0) {
        metrics.meanAbsoluteError = absoluteErrorSum / static_cast<double>(metrics.sampleCount);
        metrics.meanSquaredError = squaredErrorSum / static_cast<double>(metrics.sampleCount);
        calibrationBias /= static_cast<double>(metrics.sampleCount);
    }

    return TrainedModelSummary{algorithm, metrics, calibrationBias};
}

}  // namespace quantum_orion