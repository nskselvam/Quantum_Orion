#pragma once

#include "drivers/HttpDriver.hpp"

#include <string>

namespace trafficos::drivers {

class DjangoDriver {
public:
    explicit DjangoDriver(std::string baseUrl);

    HttpResponse health() const;
    HttpResponse runQuantumRoute(const std::string& routeJsonPayload) const;
    HttpResponse runRoute(const std::string& routeJsonPayload) const;
    HttpResponse startSimulation(const std::string& routeJsonPayload) const;
    HttpResponse traffic() const;
    HttpResponse vehicles() const;
    HttpResponse roads() const;
    HttpResponse statistics() const;

    const std::string& baseUrl() const { return baseUrl_; }

private:
    std::string baseUrl_;
    HttpDriver http_;
};

}  // namespace trafficos::drivers
