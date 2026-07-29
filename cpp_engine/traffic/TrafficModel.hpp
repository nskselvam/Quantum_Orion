#pragma once

namespace quantum_orion {

class TrafficModel {
public:
    [[nodiscard]] double predictMultiplier(double congestionLevel) const;
};

}  // namespace quantum_orion
