#pragma once

#include <algorithm>

#include "LinearTrafficModel.hpp"
#include "NeuralTrafficModel.hpp"

namespace quantum_orion {

class HybridTrafficModel final : public TrafficModel {
public:
    [[nodiscard]] TrafficPrediction predict(const FeatureVector& features) const override {
        const auto linear = linearModel_.predict(features);
        const auto neural = neuralModel_.predict(features);

        const double congestionScore = (linear.congestionScore + neural.congestionScore) / 2.0;
        const double averageSpeedKph = (linear.averageSpeedKph + neural.averageSpeedKph) / 2.0;
        const double estimatedDelayMinutes = (linear.estimatedDelayMinutes + neural.estimatedDelayMinutes) / 2.0;
        const double routeScore = (linear.routeScore + neural.routeScore) / 2.0;
        const double trafficMultiplier = (linear.trafficMultiplier + neural.trafficMultiplier) / 2.0;

        return TrafficPrediction{
            {},
            congestionScore,
            averageSpeedKph,
            estimatedDelayMinutes,
            routeScore,
            trafficMultiplier,
            std::max(linear.quboSize, neural.quboSize),
        };
    }

private:
    LinearTrafficModel linearModel_;
    NeuralTrafficModel neuralModel_;
};

}  // namespace quantum_orion