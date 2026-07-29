cmake_minimum_required(VERSION 3.20)
project(QuantumOrionCppEngine LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)

add_library(quantum_orion_cpp_engine
    graph/Graph.cpp
    routing/CandidateRoutes.cpp
    traffic/TrafficModel.cpp
    costs/CostFunction.cpp
    qubo/QUBOGenerator.cpp
    classical/Dijkstra.cpp
    classical/AStar.cpp
    engine/RouteEngine.cpp
    bindings/pybind_module.cpp
)

add_executable(quantum_orion_route_cli
    engine/route_cli.cpp
)

target_link_libraries(quantum_orion_route_cli PRIVATE quantum_orion_cpp_engine)

target_include_directories(quantum_orion_cpp_engine PUBLIC
    ${CMAKE_CURRENT_SOURCE_DIR}
)
