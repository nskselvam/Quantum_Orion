#pragma once

#include <string>

namespace trafficos::drivers {

struct HttpResponse {
    int statusCode;
    std::string body;
    std::string error;
};

class HttpDriver {
public:
    HttpResponse get(const std::string& url) const;
    HttpResponse postJson(const std::string& url, const std::string& jsonPayload) const;

private:
    HttpResponse executeCurl(const std::string& command) const;
};

}  // namespace trafficos::drivers
