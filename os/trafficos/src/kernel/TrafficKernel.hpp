#pragma once

#include "services/ClosedLoopController.hpp"

namespace trafficos::kernel {

class TrafficKernel {
public:
    explicit TrafficKernel(services::ClosedLoopController controller);

    int boot();

private:
    services::ClosedLoopController controller_;
};

}  // namespace trafficos::kernel
