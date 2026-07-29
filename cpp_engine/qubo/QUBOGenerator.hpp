#pragma once

#include <cstddef>
#include <vector>

namespace quantum_orion {

class QUBOGenerator {
public:
    using Matrix = std::vector<std::vector<double>>;

    [[nodiscard]] Matrix build(std::size_t variableCount) const;
};

}  // namespace quantum_orion
