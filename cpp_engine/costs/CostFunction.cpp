#include "CostFunction.hpp"

namespace quantum_orion {

double CostFunction::compute(double distanceMeters, double travelTimeSeconds, double trafficMultiplier) const {
    const double distanceKm = distanceMeters / 1000.0;
    const double travelMinutes = travelTimeSeconds / 60.0;
    const double congestionPenalty = trafficMultiplier > 1.0 ? (trafficMultiplier - 1.0) * 8.0 : 0.0;

    return (distanceKm * 0.55) +
           (travelMinutes * 0.35 * trafficMultiplier) +
           congestionPenalty;
}

}  // namespace quantum_orion
