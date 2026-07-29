#pragma once

namespace quantum_orion {

class CostFunction {
public:
    [[nodiscard]] double compute(double distanceMeters, double travelTimeSeconds, double trafficMultiplier) const;
};

}  // namespace quantum_orion
