#include "QUBOGenerator.hpp"

namespace quantum_orion {

QUBOGenerator::Matrix QUBOGenerator::build(std::size_t variableCount) const {
    Matrix matrix(variableCount, std::vector<double>(variableCount, 0.0));

    for (std::size_t row = 0; row < variableCount; ++row) {
        matrix[row][row] = 1.0 + (static_cast<double>(row) / static_cast<double>(variableCount + 1));

        for (std::size_t column = row + 1; column < variableCount; ++column) {
            const double coupling = column == row + 1 ? 0.15 : 0.05;
            matrix[row][column] = coupling;
            matrix[column][row] = coupling;
        }
    }

    return matrix;
}

}  // namespace quantum_orion
