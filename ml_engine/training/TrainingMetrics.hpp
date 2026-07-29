#pragma once

#include <cstddef>

namespace quantum_orion {

struct TrainingMetrics {
    std::size_t sampleCount{};
    double meanAbsoluteError{};
    double meanSquaredError{};
};

}  // namespace quantum_orion