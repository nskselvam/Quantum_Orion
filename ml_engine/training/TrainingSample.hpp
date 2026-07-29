#pragma once

#include "../inference/FeatureVector.hpp"

namespace quantum_orion {

struct TrainingSample {
    FeatureVector features;
    double targetCongestionScore{};
    double targetAverageSpeedKph{};
    double targetDelayMinutes{};
};

}  // namespace quantum_orion