#pragma once

#include <algorithm>

#include "TrafficModel.hpp"

namespace quantum_orion {

class LinearTrafficModel final : public TrafficModel {
public:
    [[nodiscard]] TrafficPrediction predict(const FeatureVector& features) const override {
        const double distanceKm = featureValue(features, 0);
        const double travelHours = featureValue(features, 1);
        const double graphNodes = featureValue(features, 2, 2.0);
        const double graphEdges = featureValue(features, 3, 1.0);
        const double trafficHint = featureValue(features, 4, 1.0);

        double congestionScore = 0.12 + (distanceKm / 160.0) + (travelHours * 0.45) + ((graphNodes + graphEdges) / 55.0) + ((trafficHint - 1.0) * 0.35);
        if (congestionScore < 0.0) {
            congestionScore = 0.0;
        } else if (congestionScore > 1.0) {
            congestionScore = 1.0;
        }

        const double trafficMultiplier = 1.0 + (congestionScore * 0.82);
        const double averageSpeedKph = std::max(14.0, 80.0 - (congestionScore * 38.0));
        const double estimatedDelayMinutes = std::max(0.5, (travelHours * 60.0) * congestionScore * 0.85 + distanceKm * 0.02);
        const double routeScore = (distanceKm * 0.42) + (estimatedDelayMinutes * 1.15) + (trafficMultiplier * 6.0);

        return TrafficPrediction{
            {},
            congestionScore,
            averageSpeedKph,
            estimatedDelayMinutes,
            routeScore,
            trafficMultiplier,
            static_cast<std::size_t>(std::max(4.0, (graphNodes + graphEdges) * 2.0)),
        };
    }
};

}  // namespace quantum_orion