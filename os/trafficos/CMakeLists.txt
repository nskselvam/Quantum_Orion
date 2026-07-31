cmake_minimum_required(VERSION 3.16)
project(trafficos LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)

add_executable(trafficos
    src/main.cpp
    src/kernel/TrafficKernel.cpp
    src/drivers/HttpDriver.cpp
    src/drivers/DjangoDriver.cpp
    src/services/ClosedLoopController.cpp
)

target_include_directories(trafficos PRIVATE src)
