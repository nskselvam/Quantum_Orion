#include "kernel/TrafficKernel.hpp"

#include <iostream>

namespace trafficos::kernel {

TrafficKernel::TrafficKernel(services::ClosedLoopController controller)
    : controller_(std::move(controller)) {}

int TrafficKernel::boot() {
    std::cout << "[Kernel] Initializing scheduler, memory manager, and driver layer" << std::endl;
    int code = controller_.run();
    std::cout << "[Kernel] Shutdown with code " << code << std::endl;
    return code;
}

}  // namespace trafficos::kernel
