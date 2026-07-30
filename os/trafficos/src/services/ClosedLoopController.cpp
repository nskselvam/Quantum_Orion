#include "services/ClosedLoopController.hpp"

#include <chrono>
#include <iomanip>
#include <iostream>
#include <regex>
#include <sstream>
#include <thread>

namespace trafficos::services {

ClosedLoopController::ClosedLoopController(drivers::DjangoDriver driver, LoopConfig config)
    : driver_(std::move(driver)), config_(std::move(config)) {}

std::string ClosedLoopController::createRoutePayload(const LoopConfig& cfg) {
    std::ostringstream oss;
    oss << std::fixed << std::setprecision(6)
        << "{"
        << "\"origin\":{\"latitude\":" << cfg.originLat << ",\"longitude\":" << cfg.originLng << "},"
        << "\"destination\":{\"latitude\":" << cfg.destLat << ",\"longitude\":" << cfg.destLng << "},"
        << "\"mode\":\"" << cfg.mode << "\"," 
        << "\"profile\":\"driving\"," 
        << "\"originLabel\":\"TrafficOS Source\"," 
        << "\"destinationLabel\":\"TrafficOS Destination\""
        << "}";
    return oss.str();
}

double ClosedLoopController::extractDouble(const std::string& json, const std::string& key, double fallback) {
    std::regex pattern("\\\"" + key + "\\\"\\s*:\\s*(-?[0-9]+(?:\\.[0-9]+)?)");
    std::smatch match;
    if (std::regex_search(json, match, pattern) && match.size() > 1) {
        try {
            return std::stod(match[1].str());
        } catch (...) {
            return fallback;
        }
    }
    return fallback;
}

int ClosedLoopController::extractInt(const std::string& json, const std::string& key, int fallback) {
    std::regex pattern("\\\"" + key + "\\\"\\s*:\\s*([0-9]+)");
    std::smatch match;
    if (std::regex_search(json, match, pattern) && match.size() > 1) {
        try {
            return std::stoi(match[1].str());
        } catch (...) {
            return fallback;
        }
    }
    return fallback;
}

std::string ClosedLoopController::extractString(const std::string& json, const std::string& key, const std::string& fallback) {
    std::regex pattern("\\\"" + key + "\\\"\\s*:\\s*\\\"([^\\\"]+)\\\"");
    std::smatch match;
    if (std::regex_search(json, match, pattern) && match.size() > 1) {
        return match[1].str();
    }
    return fallback;
}

bool ClosedLoopController::hasField(const std::string& json, const std::string& key) {
    std::regex pattern("\\\"" + key + "\\\"\\s*:");
    return std::regex_search(json, pattern);
}

int ClosedLoopController::run() {
    std::cout << "[TrafficOS] Booting microkernel runtime" << std::endl;
    std::cout << "[TrafficOS] Django endpoint: " << driver_.baseUrl() << std::endl;

    auto health = driver_.health();
    if (health.statusCode != 200) {
        std::cerr << "[TrafficOS][ERROR] health check failed, status=" << health.statusCode
                  << " error=" << health.error << std::endl;
        return 2;
    }

    std::cout << "[TrafficOS] Health status: "
              << extractString(health.body, "status", "unknown") << std::endl;

    const std::string payload = createRoutePayload(config_);

    for (int cycle = 1; cycle <= config_.cycles; ++cycle) {
        std::cout << "\n[TrafficOS][Cycle " << cycle << "/" << config_.cycles << "]" << std::endl;

        auto pipelineResp = driver_.runQuantumRoute(payload);
        if (pipelineResp.statusCode != 201 && pipelineResp.statusCode != 200) {
            std::cerr << "[TrafficOS][WARN] /api/quantum-route failed status=" << pipelineResp.statusCode << std::endl;
        } else {
            const bool hasCpp = hasField(pipelineResp.body, "cpp");
            const bool hasMl = hasField(pipelineResp.body, "ml");
            const bool hasQuantum = hasField(pipelineResp.body, "quantum");
            const bool hasPipeline = hasField(pipelineResp.body, "pipeline");
            std::cout << "  pipeline check: cpp=" << (hasCpp ? "ok" : "missing")
                      << " ml=" << (hasMl ? "ok" : "missing")
                      << " quantum=" << (hasQuantum ? "ok" : "missing")
                      << " pipeline=" << (hasPipeline ? "ok" : "missing")
                      << std::endl;
        }

        auto routeResp = driver_.runRoute(payload);
        if (routeResp.statusCode != 200) {
            std::cerr << "[TrafficOS][WARN] /routes failed status=" << routeResp.statusCode << std::endl;
        } else {
            std::cout << "  route duration(s): " << extractDouble(routeResp.body, "durationSeconds", -1.0)
                      << " distance(m): " << extractDouble(routeResp.body, "distanceMeters", -1.0) << std::endl;
        }

        auto simResp = driver_.startSimulation(payload);
        if (simResp.statusCode != 200) {
            std::cerr << "[TrafficOS][WARN] /simulation/start failed status=" << simResp.statusCode << std::endl;
        } else {
            std::cout << "  sim mode: " << extractString(simResp.body, "optimizationMode", config_.mode)
                      << " active vehicles: " << extractInt(simResp.body, "active_vehicles", -1) << std::endl;
        }

        auto trafficResp = driver_.traffic();
        auto vehiclesResp = driver_.vehicles();
        auto roadsResp = driver_.roads();
        auto statsResp = driver_.statistics();

        if (trafficResp.statusCode == 200) {
            std::cout << "  traffic congestion: " << extractDouble(trafficResp.body, "congestion_score", -1.0)
                      << " avg speed(kph): " << extractDouble(trafficResp.body, "average_speed_kph", -1.0)
                      << std::endl;
        }

        if (statsResp.statusCode == 200) {
            std::cout << "  stats active vehicles: " << extractInt(statsResp.body, "activeVehicles", -1)
                      << " avg travel time(min): " << extractDouble(statsResp.body, "averageTravelTimeMinutes", -1.0)
                      << std::endl;
        }

        std::cout << "  driver reads => vehicles status: " << vehiclesResp.statusCode
                  << ", roads status: " << roadsResp.statusCode << std::endl;

        if (cycle < config_.cycles) {
            std::this_thread::sleep_for(std::chrono::milliseconds(config_.sleepMs));
        }
    }

    std::cout << "\n[TrafficOS] Closed-loop execution complete." << std::endl;
    return 0;
}

}  // namespace trafficos::services
