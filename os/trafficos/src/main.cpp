#include "drivers/DjangoDriver.hpp"
#include "kernel/TrafficKernel.hpp"
#include "services/ClosedLoopController.hpp"

#include <cstdlib>
#include <iostream>
#include <string>

namespace {

int parseIntArg(const char* raw, int fallback) {
    if (!raw) {
        return fallback;
    }
    try {
        return std::stoi(raw);
    } catch (...) {
        return fallback;
    }
}

}

int main(int argc, char** argv) {
    std::string baseUrl = argc > 1 ? argv[1] : "http://127.0.0.1:8000";
    int cycles = argc > 2 ? parseIntArg(argv[2], 5) : 5;
    int sleepMs = argc > 3 ? parseIntArg(argv[3], 1000) : 1000;
    std::string mode = argc > 4 ? argv[4] : "hybrid";

    trafficos::services::LoopConfig config;
    config.cycles = cycles;
    config.sleepMs = sleepMs;
    config.mode = mode;

    trafficos::drivers::DjangoDriver django(baseUrl);
    trafficos::services::ClosedLoopController controller(std::move(django), config);
    trafficos::kernel::TrafficKernel kernel(std::move(controller));

    std::cout << "TrafficOS starting with baseUrl=" << baseUrl
              << " cycles=" << cycles << " sleepMs=" << sleepMs << " mode=" << mode << std::endl;

    return kernel.boot();
}
