#pragma once

#include <algorithm>
#include <array>
#include <cmath>

#include "TrafficModel.hpp"

namespace quantum_orion {

class NeuralTrafficModel final : public TrafficModel {
public:
    [[nodiscard]] TrafficPrediction predict(const FeatureVector& features) const override {
        const std::array<double, 5> inputWeightsA{0.22, 0.31, 0.17, 0.08, 0.14};
        const std::array<double, 5> inputWeightsB{0.15, 0.26, 0.22, 0.11, 0.20};
        const std::array<double, 5> inputWeightsC{0.18, 0.24, 0.12, 0.18, 0.16};

        const double hiddenA = std::tanh(dot(features, inputWeightsA, 0.1));
        const double hiddenB = std::tanh(dot(features, inputWeightsB, 0.08));
        const double hiddenC = std::tanh(dot(features, inputWeightsC, 0.12));

        double congestionScore = 0.14 + (hiddenA * 0.24) + (hiddenB * 0.28) + (hiddenC * 0.22);
        if (congestionScore < 0.0) {
            congestionScore = 0.0;
        } else if (congestionScore > 1.0) {
            congestionScore = 1.0;
        }

        const double trafficMultiplier = 1.0 + (congestionScore * 0.94);
        const double averageSpeedKph = std::max(12.0, 88.0 - (congestionScore * 44.0));
        const double estimatedDelayMinutes = std::max(0.5, (1.0 + hiddenA + hiddenB + hiddenC) * congestionScore * 11.0);
        const double routeScore = (congestionScore * 100.0) + (estimatedDelayMinutes * 1.4) + (trafficMultiplier * 4.0);

        return TrafficPrediction{
            {},
            congestionScore,
            averageSpeedKph,
            estimatedDelayMinutes,
            routeScore,
            trafficMultiplier,
            static_cast<std::size_t>(std::max(4.0, 4.0 + ((hiddenA + hiddenB + hiddenC) * 3.0))),
        };
    }

private:
    template <std::size_t N>
    [[nodiscard]] static double dot(const FeatureVector& features, const std::array<double, N>& weights, double bias) {
        double value = bias;
        for (std::size_t index = 0; index < weights.size(); ++index) {
            value += featureValue(features, index) * weights[index];
        }

        return value;
    }
};

}  // namespace quantum_orion