# ESP32-S3 Hardware Demo for QT-6.20 Green Wave

This folder contains a hardware-level demo for the problem statement using:
- 1 x ESP32-S3
- 4 x LEDs (one per intersection)
- 4 x 220R resistors
- Breadboard + jumper wires
- Thonny IDE (MicroPython)

## What This Demo Shows

The firmware in [main.py](main.py) demonstrates all required evaluation themes on-device:

1. Traffic network model:
- 4 intersections
- dynamic demand per intersection
- conflict matrix between intersections

2. QUBO formulation:
- one-hot slot selection variables for each intersection and time slot
- objective terms for wait time, overlap, and green-wave continuity

3. Quantum-style optimization:
- simulated annealing QUBO minimization with explicit tunneling jump moves (hardware-friendly proxy for quantum annealing behavior)

4. Classical baseline:
- fixed-time phase offsets

5. Performance comparison:
- wait/congestion/overlap/emission metrics
- percentage improvements printed over serial

6. Visualization on hardware:
- LEDs animate classical schedule, then optimized schedule
- metric improvements shown via blink counts

## LED Wiring

Use these default GPIOs (change in [main.py](main.py) if needed):
- LED1 -> GPIO2
- LED2 -> GPIO4
- LED3 -> GPIO5
- LED4 -> GPIO18

For each LED:
- GPIO pin -> resistor (220R) -> LED anode (+)
- LED cathode (-) -> GND

## Thonny Setup (ESP32-S3)

1. Install MicroPython firmware on ESP32-S3 (if not already).
2. Open Thonny.
3. Select interpreter: MicroPython (ESP32).
4. Open [main.py](main.py).
5. Save to device as `main.py`.
6. Press Run or reset board.

## Demo Script for Jury

Use this narration while LEDs run:

1. "Now you are seeing the classical fixed-time baseline."
2. "Now the QUBO-based optimizer computes improved green-wave offsets."
3. "The second LED sequence is the optimized schedule."
4. "Final blinks indicate improvement metrics:"
   - LED1: travel/wait reduction
   - LED2: congestion reduction
   - LED3: overlap reduction
   - LED4: emission reduction

## Notes

- This is intentionally small-scale for hardware demonstration.
- The same QUBO logic scales to larger city graphs in your full software pipeline.
- If LEDs do not blink, confirm pin numbers and grounding.
