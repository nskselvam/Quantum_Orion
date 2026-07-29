#pragma once

#include <string_view>

namespace quantum_orion {

enum class AlgorithmKind {
    Linear,
    Neural,
    Hybrid,
};

inline std::string_view algorithmKindName(AlgorithmKind kind) {
    switch (kind) {
        case AlgorithmKind::Linear:
            return "linear";
        case AlgorithmKind::Neural:
            return "neural";
        case AlgorithmKind::Hybrid:
        default:
            return "hybrid";
    }
}

inline AlgorithmKind algorithmKindFromString(std::string_view value) {
    if (value == "linear") {
        return AlgorithmKind::Linear;
    }

    if (value == "neural") {
        return AlgorithmKind::Neural;
    }

    return AlgorithmKind::Hybrid;
}

}  // namespace quantum_orion