#pragma once

#include <fstream>
#include <sstream>
#include <string>
#include <vector>

#include "TrainingSample.hpp"

namespace quantum_orion {

inline std::vector<TrainingSample> loadTrainingSamples(const std::string& datasetPath = "datasets/route_training_samples.csv") {
    std::ifstream input(datasetPath);
    std::vector<TrainingSample> samples;

    if (!input.is_open()) {
        return samples;
    }

    std::string line;
    std::getline(input, line);  // Skip header.

    while (std::getline(input, line)) {
        if (line.empty()) {
            continue;
        }

        std::stringstream stream(line);
        std::string cell;
        std::vector<double> values;
        values.reserve(8);

        while (std::getline(stream, cell, ',')) {
            values.push_back(std::stod(cell));
        }

        if (values.size() < 8) {
            continue;
        }

        samples.push_back(TrainingSample{
            FeatureVector{{values[0], values[1], values[2], values[3], values[4]}},
            values[5],
            values[6],
            values[7],
        });
    }

    return samples;
}

}  // namespace quantum_orion