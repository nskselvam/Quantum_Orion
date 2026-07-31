#pragma once

#include "drivers/DjangoDriver.hpp"

#include <string>

namespace trafficos::services {

struct LoopConfig {
    int cycles = 5;
    int sleepMs = 1000;
    std::string mode = "hybrid";
    double originLat = 13.0815;
    double originLng = 80.2745;
    double destLat = 13.0908;
    double destLng = 80.2862;
};

class ClosedLoopController {
public:
    ClosedLoopController(drivers::DjangoDriver driver, LoopConfig config);

    int run();

private:
    drivers::DjangoDriver driver_;
    LoopConfig config_;

    static std::string createRoutePayload(const LoopConfig& cfg);
    static double extractDouble(const std::string& json, const std::string& key, double fallback);
    static int extractInt(const std::string& json, const std::string& key, int fallback);
    static std::string extractString(const std::string& json, const std::string& key, const std::string& fallback);
    static bool hasField(const std::string& json, const std::string& key);
};

}  // namespace trafficos::services
