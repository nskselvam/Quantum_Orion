#include "TrafficModel.hpp"

namespace quantum_orion {

double TrafficModel::predictMultiplier(double congestionLevel) const {
    if (congestionLevel < 0.0) {
        congestionLevel = 0.0;
    }

    if (congestionLevel > 1.0) {
        congestionLevel = 1.0;
    }

    return 1.0 + (congestionLevel * 0.9);
}

}  // namespace quantum_orion
