#pragma once

#include <memory>

#include "../inference/FeatureVector.hpp"
#include "../predictor.hpp"

namespace quantum_orion {

class TrafficModel {
public:
    virtual ~TrafficModel() = default;

    [[nodiscard]] virtual TrafficPrediction predict(const FeatureVector& features) const = 0;
};

using TrafficModelPtr = std::unique_ptr<TrafficModel>;

}  // namespace quantum_orion