#pragma once

#include "AlgorithmKind.hpp"
#include "HybridTrafficModel.hpp"

namespace quantum_orion {

inline TrafficModelPtr createTrafficModel(AlgorithmKind kind) {
    switch (kind) {
        case AlgorithmKind::Linear:
            return std::make_unique<LinearTrafficModel>();
        case AlgorithmKind::Neural:
            return std::make_unique<NeuralTrafficModel>();
        case AlgorithmKind::Hybrid:
        default:
            return std::make_unique<HybridTrafficModel>();
    }
}

}  // namespace quantum_orion