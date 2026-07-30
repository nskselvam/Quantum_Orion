#include "drivers/HttpDriver.hpp"

#include <array>
#include <cstdio>
#include <sstream>

namespace trafficos::drivers {

namespace {

std::string shellEscape(const std::string& input) {
    std::string escaped;
    escaped.reserve(input.size() + 8);
    for (char ch : input) {
        if (ch == '\\' || ch == '"' || ch == '$' || ch == '`') {
            escaped.push_back('\\');
        }
        escaped.push_back(ch);
    }
    return escaped;
}

std::string shellSingleQuote(const std::string& input) {
    std::string out;
    out.reserve(input.size() + 8);
    out.push_back('\'');
    for (char ch : input) {
        if (ch == '\'') {
            out.append("'\\''");
        } else {
            out.push_back(ch);
        }
    }
    out.push_back('\'');
    return out;
}

}  // namespace

HttpResponse HttpDriver::get(const std::string& url) const {
    std::ostringstream cmd;
    cmd << "curl -sS -w \"__STATUS__%{http_code}\" \"" << shellEscape(url) << "\"";
    return executeCurl(cmd.str());
}

HttpResponse HttpDriver::postJson(const std::string& url, const std::string& jsonPayload) const {
    std::ostringstream cmd;
    cmd << "curl -sS -w \"__STATUS__%{http_code}\" -X POST "
        << "-H 'Content-Type: application/json' "
        << "-d " << shellSingleQuote(jsonPayload) << " "
        << "\"" << shellEscape(url) << "\"";
    return executeCurl(cmd.str());
}

HttpResponse HttpDriver::executeCurl(const std::string& command) const {
    std::array<char, 4096> buffer{};
    std::string output;

    FILE* pipe = popen(command.c_str(), "r");
    if (!pipe) {
        return {0, "", "failed to open curl process"};
    }

    while (fgets(buffer.data(), static_cast<int>(buffer.size()), pipe) != nullptr) {
        output.append(buffer.data());
    }

    int closeCode = pclose(pipe);
    if (closeCode != 0) {
        return {0, "", "curl returned non-zero exit status"};
    }

    const std::string marker = "__STATUS__";
    std::size_t split = output.rfind(marker);
    if (split == std::string::npos || split + marker.size() >= output.size()) {
        return {0, output, "unable to parse status code"};
    }

    std::string statusText = output.substr(split + marker.size());
    std::string body = output.substr(0, split);

    int status = 0;
    try {
        status = std::stoi(statusText);
    } catch (...) {
        return {0, body, "unable to parse numeric status code"};
    }

    return {status, body, ""};
}

}  // namespace trafficos::drivers
