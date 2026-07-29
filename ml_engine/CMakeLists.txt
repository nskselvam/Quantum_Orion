cmake_minimum_required(VERSION 3.20)
project(QuantumOrionMlEngine LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)

set(CPP_ENGINE_SOURCE_DIR "${CMAKE_CURRENT_LIST_DIR}/../cpp_engine" CACHE PATH "Path to the cpp_engine source tree")
set(CPP_ENGINE_BUILD_DIR "${CPP_ENGINE_SOURCE_DIR}/build" CACHE PATH "Path to the cpp_engine build tree")

add_executable(quantum_orion_ml_predictor
    predictor.cpp
    predictor_cli.cpp
)

target_include_directories(quantum_orion_ml_predictor PRIVATE
    ${CMAKE_CURRENT_SOURCE_DIR}
    ${CPP_ENGINE_SOURCE_DIR}
)

target_link_libraries(quantum_orion_ml_predictor PRIVATE
    ${CPP_ENGINE_BUILD_DIR}/libquantum_orion_cpp_engine.a
)