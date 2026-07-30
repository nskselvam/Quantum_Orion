#include "drivers/DjangoDriver.hpp"

namespace trafficos::drivers {

DjangoDriver::DjangoDriver(std::string baseUrl) : baseUrl_(std::move(baseUrl)) {}

HttpResponse DjangoDriver::health() const {
    return http_.get(baseUrl_ + "/api/health/");
}

HttpResponse DjangoDriver::runQuantumRoute(const std::string& routeJsonPayload) const {
    return http_.postJson(baseUrl_ + "/api/quantum-route/", routeJsonPayload);
}

HttpResponse DjangoDriver::runRoute(const std::string& routeJsonPayload) const {
    return http_.postJson(baseUrl_ + "/routes/", routeJsonPayload);
}

HttpResponse DjangoDriver::startSimulation(const std::string& routeJsonPayload) const {
    return http_.postJson(baseUrl_ + "/simulation/start/", routeJsonPayload);
}

HttpResponse DjangoDriver::traffic() const {
    return http_.get(baseUrl_ + "/traffic/");
}

HttpResponse DjangoDriver::vehicles() const {
    return http_.get(baseUrl_ + "/vehicles/");
}

HttpResponse DjangoDriver::roads() const {
    return http_.get(baseUrl_ + "/roads/");
}

HttpResponse DjangoDriver::statistics() const {
    return http_.get(baseUrl_ + "/statistics/");
}

}  // namespace trafficos::drivers
