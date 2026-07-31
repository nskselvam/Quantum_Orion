from machine import Pin
import math
import random
import time

# QT-6.20 Green Wave Hardware Demo
# ESP32-S3 + 4 LEDs + MicroPython (Thonny)
#
# What this firmware demonstrates:
# - Random city traffic snapshot generation
# - Classical baseline optimization (fixed-time + greedy)
# - Quantum-style QUBO optimization (simulated annealing + tunneling jumps)
# - Hybrid optimization (anneal + local refinement)
# - Live LED schedule playback + metric comparison blinks

# -----------------------------
# Hardware configuration
# -----------------------------
LED_PINS = [2, 4, 5, 18]
LEDS = [Pin(pin, Pin.OUT) for pin in LED_PINS]

# -----------------------------
# Model size
# -----------------------------
NUM_INTERSECTIONS = 4
CYCLE_SLOTS = 8
BIT_COUNT = NUM_INTERSECTIONS * CYCLE_SLOTS

# QUBO weights
W_ONE_HOT = 22.0
W_WAIT = 1.05
W_OVERLAP = 2.8
W_WAVE = 1.7

# Timing
SLOT_TIME_MS = 260
MODE_CYCLES = 2
METRIC_BLINK_MS = 120
MODE_TRANSITION_DELAY_MS = 700
METRIC_SECTION_DELAY_MS = 450
ROUND_DELAY_MS = 1300


def all_leds_off():
    for led in LEDS:
        led.value(0)


def blink_led(idx, times, on_ms=120, off_ms=80):
    if idx < 0 or idx >= len(LEDS):
        return
    led = LEDS[idx]
    for _ in range(times):
        led.value(1)
        time.sleep_ms(on_ms)
        led.value(0)
        time.sleep_ms(off_ms)


def blink_all(times, on_ms=90, off_ms=70):
    for _ in range(times):
        for led in LEDS:
            led.value(1)
        time.sleep_ms(on_ms)
        all_leds_off()
        time.sleep_ms(off_ms)


def bit_index(intersection_idx, slot_idx):
    return intersection_idx * CYCLE_SLOTS + slot_idx


def slot_distance(a, b):
    d = b - a
    if d < 0:
        d += CYCLE_SLOTS
    return d


def slot_abs_cyclic_diff(a, b):
    d = abs(a - b)
    return min(d, CYCLE_SLOTS - d)


def random_city_snapshot():
    # Generate random traffic demand and conflict structure each demo round.
    demand = [random.randint(12, 36) for _ in range(NUM_INTERSECTIONS)]
    arrival_slot = [random.getrandbits(3) % CYCLE_SLOTS for _ in range(NUM_INTERSECTIONS)]

    conflict = [[0 for _ in range(NUM_INTERSECTIONS)] for _ in range(NUM_INTERSECTIONS)]
    for i in range(NUM_INTERSECTIONS):
        for j in range(i + 1, NUM_INTERSECTIONS):
            c = random.randint(1, 4)
            conflict[i][j] = c
            conflict[j][i] = c

    # Corridor wave links for "green wave" behavior.
    wave_gap = {
        (0, 1): random.randint(1, 3),
        (1, 2): random.randint(1, 3),
        (2, 3): random.randint(1, 3),
    }

    return {
        "demand": demand,
        "arrival_slot": arrival_slot,
        "conflict": conflict,
        "wave_gap": wave_gap,
    }


def build_qubo_matrix(snapshot):
    demand = snapshot["demand"]
    arrival_slot = snapshot["arrival_slot"]
    conflict = snapshot["conflict"]
    wave_gap = snapshot["wave_gap"]

    q = [[0.0 for _ in range(BIT_COUNT)] for _ in range(BIT_COUNT)]

    # One-hot per intersection: exactly one green start slot.
    for i in range(NUM_INTERSECTIONS):
        for t in range(CYCLE_SLOTS):
            a = bit_index(i, t)
            q[a][a] += -W_ONE_HOT
        for t1 in range(CYCLE_SLOTS):
            for t2 in range(t1 + 1, CYCLE_SLOTS):
                a = bit_index(i, t1)
                b = bit_index(i, t2)
                q[a][b] += 2.0 * W_ONE_HOT

    # Wait/travel proxy cost.
    for i in range(NUM_INTERSECTIONS):
        for t in range(CYCLE_SLOTS):
            a = bit_index(i, t)
            wait_slots = slot_distance(arrival_slot[i], t)
            q[a][a] += W_WAIT * demand[i] * wait_slots

    # Conflict overlap cost.
    for i in range(NUM_INTERSECTIONS):
        for j in range(i + 1, NUM_INTERSECTIONS):
            c = conflict[i][j]
            if c <= 0:
                continue
            for t in range(CYCLE_SLOTS):
                a = bit_index(i, t)
                b = bit_index(j, t)
                q[a][b] += W_OVERLAP * c

    # Green-wave progression penalty.
    for ij, gap in wave_gap.items():
        i = ij[0]
        j = ij[1]
        for ti in range(CYCLE_SLOTS):
            for tj in range(CYCLE_SLOTS):
                a = bit_index(i, ti)
                b = bit_index(j, tj)
                actual_gap = slot_distance(ti, tj)
                deviation = slot_abs_cyclic_diff(actual_gap, gap)
                q[a][b] += W_WAVE * deviation

    return q


def qubo_energy(bits, q):
    e = 0.0
    for i in range(BIT_COUNT):
        if bits[i] == 0:
            continue
        e += q[i][i]
        for j in range(i + 1, BIT_COUNT):
            if bits[j] == 1:
                e += q[i][j]
    return e


def random_one_hot_bits():
    bits = [0 for _ in range(BIT_COUNT)]
    for i in range(NUM_INTERSECTIONS):
        t = random.getrandbits(3) % CYCLE_SLOTS
        bits[bit_index(i, t)] = 1
    return bits


def decode_offsets(bits):
    offsets = [0 for _ in range(NUM_INTERSECTIONS)]
    for i in range(NUM_INTERSECTIONS):
        chosen = 0
        best_v = -1
        for t in range(CYCLE_SLOTS):
            v = bits[bit_index(i, t)]
            if v > best_v:
                best_v = v
                chosen = t
        offsets[i] = chosen
    return offsets


def anneal_solve(q, steps=5400, tunnel_base_prob=0.04):
    bits = random_one_hot_bits()
    cur_e = qubo_energy(bits, q)
    best_bits = bits[:]
    best_e = cur_e
    tunnel_attempts = 0
    tunnel_accepts = 0

    t0 = 8.2

    for s in range(steps):
        temp = t0 * (1.0 - (s / steps)) + 0.06
        norm_temp = temp / t0
        # Tunneling gets relatively stronger late in the anneal at low temperature.
        tunnel_prob = tunnel_base_prob + (1.0 - norm_temp) * 0.22

        cand = bits[:]
        tunneled = False

        if random.random() < tunnel_prob:
            tunneled = True
            tunnel_attempts += 1

            # Multi-variable jump: reset two random intersection rows to random slots.
            row_a = random.getrandbits(2) % NUM_INTERSECTIONS
            row_b = random.getrandbits(2) % NUM_INTERSECTIONS
            if row_b == row_a:
                row_b = (row_b + 1) % NUM_INTERSECTIONS

            for row in (row_a, row_b):
                for t in range(CYCLE_SLOTS):
                    cand[bit_index(row, t)] = 0
                jump_slot = random.getrandbits(3) % CYCLE_SLOTS
                cand[bit_index(row, jump_slot)] = 1
        else:
            # Thermal local move.
            row = random.getrandbits(2) % NUM_INTERSECTIONS
            t1 = random.getrandbits(3) % CYCLE_SLOTS
            t2 = random.getrandbits(3) % CYCLE_SLOTS
            while t2 == t1:
                t2 = random.getrandbits(3) % CYCLE_SLOTS

            a = bit_index(row, t1)
            b = bit_index(row, t2)
            cand[a] = 1 - cand[a]
            cand[b] = 1 - cand[b]

        cand_e = qubo_energy(cand, q)
        delta = cand_e - cur_e

        if tunneled:
            # Tunneling acceptance: softer barrier crossing than thermal-only step.
            accept = (delta <= 0) or (random.random() < math.exp(-delta / (temp * 2.4)))
        else:
            accept = (delta <= 0) or (random.random() < math.exp(-delta / temp))

        if accept:
            bits = cand
            cur_e = cand_e
            if tunneled:
                tunnel_accepts += 1
            if cur_e < best_e:
                best_e = cur_e
                best_bits = bits[:]

    return best_bits, best_e, {
        "tunnel_attempts": tunnel_attempts,
        "tunnel_accepts": tunnel_accepts,
        "tunnel_accept_rate": (100.0 * tunnel_accepts / tunnel_attempts) if tunnel_attempts > 0 else 0.0,
    }


def baseline_fixed_offsets():
    # Old-school fixed-time split plan.
    return [0, 2, 4, 6]


def evaluate_schedule(offsets, snapshot):
    demand = snapshot["demand"]
    arrival_slot = snapshot["arrival_slot"]
    conflict = snapshot["conflict"]
    wave_gap = snapshot["wave_gap"]

    total_wait = 0.0
    overlap = 0.0
    wave_dev = 0.0

    for i in range(NUM_INTERSECTIONS):
        total_wait += demand[i] * slot_distance(arrival_slot[i], offsets[i])

    for i in range(NUM_INTERSECTIONS):
        for j in range(i + 1, NUM_INTERSECTIONS):
            same_slot = 1 if offsets[i] == offsets[j] else 0
            overlap += conflict[i][j] * same_slot

    for ij, gap in wave_gap.items():
        i = ij[0]
        j = ij[1]
        actual = slot_distance(offsets[i], offsets[j])
        wave_dev += slot_abs_cyclic_diff(actual, gap)

    # Proxy metrics for demo.
    congestion = 0.09 * total_wait + 3.8 * overlap + 1.6 * wave_dev
    emissions = 9.5 + 0.055 * total_wait + 1.1 * overlap + 0.45 * wave_dev

    return {
        "total_wait": total_wait,
        "overlap": overlap,
        "wave_deviation": wave_dev,
        "congestion": congestion,
        "emissions": emissions,
    }


def schedule_cost(offsets, snapshot):
    m = evaluate_schedule(offsets, snapshot)
    return 1.0 * m["total_wait"] + 6.5 * m["overlap"] + 4.0 * m["wave_deviation"]


def greedy_classical_offsets(snapshot):
    # Deterministic greedy baseline (classical heuristic).
    offsets = [0 for _ in range(NUM_INTERSECTIONS)]
    for i in range(NUM_INTERSECTIONS):
        best_t = 0
        best_cost = 1e18
        for t in range(CYCLE_SLOTS):
            offsets[i] = t
            c = schedule_cost(offsets, snapshot)
            if c < best_cost:
                best_cost = c
                best_t = t
        offsets[i] = best_t
    return offsets


def hybrid_refine_offsets(seed_offsets, snapshot, rounds=3):
    # Hybrid pass: start from quantum schedule and run local classical improvement.
    offsets = seed_offsets[:]
    for _ in range(rounds):
        improved = False
        for i in range(NUM_INTERSECTIONS):
            current_t = offsets[i]
            best_t = current_t
            best_cost = schedule_cost(offsets, snapshot)
            for t in range(CYCLE_SLOTS):
                offsets[i] = t
                c = schedule_cost(offsets, snapshot)
                if c < best_cost:
                    best_cost = c
                    best_t = t
            offsets[i] = best_t
            if best_t != current_t:
                improved = True
        if not improved:
            break
    return offsets


def pct_improvement(base_metrics, opt_metrics, key):
    b = base_metrics[key]
    o = opt_metrics[key]
    if b <= 1e-9:
        return 0.0
    return 100.0 * (b - o) / b


def is_green(slot_now, start_slot, width=2):
    return slot_distance(start_slot, slot_now) < width


def mode_header_pulse(mode_name):
    # LED4 announces mode section.
    # fixed: 1 blink, greedy: 2, quantum: 3, hybrid: 4
    count = 1
    if mode_name == "CLASSICAL_GREEDY":
        count = 2
    elif mode_name == "QUANTUM_ANNEAL":
        count = 3
    elif mode_name == "HYBRID":
        count = 4

    blink_led(3, count, on_ms=80, off_ms=80)
    time.sleep_ms(120)


def play_schedule(offsets, label, cycles=MODE_CYCLES):
    print("[MODE]", label, "offsets=", offsets)
    mode_header_pulse(label)

    for _ in range(cycles):
        for slot in range(CYCLE_SLOTS):
            for i, led in enumerate(LEDS):
                led.value(1 if is_green(slot, offsets[i], width=2) else 0)
            time.sleep_ms(SLOT_TIME_MS)

    all_leds_off()
    time.sleep_ms(MODE_TRANSITION_DELAY_MS)


def show_metric_blinks(base_metrics, best_metrics):
    # LED mapping:
    # LED1 -> wait reduction
    # LED2 -> congestion reduction
    # LED3 -> overlap reduction
    # LED4 -> emissions reduction
    imp_wait = pct_improvement(base_metrics, best_metrics, "total_wait")
    imp_cong = pct_improvement(base_metrics, best_metrics, "congestion")
    imp_ov = pct_improvement(base_metrics, best_metrics, "overlap")
    imp_co2 = pct_improvement(base_metrics, best_metrics, "emissions")

    print("\n[IMPROVEMENT_vs_CLASSICAL_FIXED]")
    print({
        "wait_pct": round(imp_wait, 2),
        "congestion_pct": round(imp_cong, 2),
        "overlap_pct": round(imp_ov, 2),
        "co2_pct": round(imp_co2, 2),
    })

    def blinks_from_pct(pct):
        return int(max(0, min(8, round(pct / 4.0))))

    values = [
        blinks_from_pct(imp_wait),
        blinks_from_pct(imp_cong),
        blinks_from_pct(imp_ov),
        blinks_from_pct(imp_co2),
    ]

    all_leds_off()
    time.sleep_ms(METRIC_SECTION_DELAY_MS)

    for i in range(4):
        blink_led(i, values[i], on_ms=METRIC_BLINK_MS, off_ms=METRIC_BLINK_MS)
        time.sleep_ms(120)

    time.sleep_ms(METRIC_SECTION_DELAY_MS)


def print_snapshot(snapshot):
    print("\n[SNAPSHOT]")
    print("Demand:", snapshot["demand"])
    print("ArrivalSlot:", snapshot["arrival_slot"])
    print("Conflict:")
    for row in snapshot["conflict"]:
        print(" ", row)
    print("WaveGap:", snapshot["wave_gap"])


def run_demo_forever():
    print("\nQT-6.20 Green Wave Hardware Demo")
    print("Board: ESP32-S3 | LEDs:", LED_PINS)
    print("Model: 4 intersections,", CYCLE_SLOTS, "slots,", BIT_COUNT, "QUBO bits")

    round_no = 0
    while True:
        round_no += 1
        print("\n================ ROUND", round_no, "================")

        snapshot = random_city_snapshot()
        print_snapshot(snapshot)

        q = build_qubo_matrix(snapshot)

        fixed_offsets = baseline_fixed_offsets()
        fixed_metrics = evaluate_schedule(fixed_offsets, snapshot)

        greedy_offsets = greedy_classical_offsets(snapshot)
        greedy_metrics = evaluate_schedule(greedy_offsets, snapshot)

        bits, e_q, tunnel_stats = anneal_solve(q, steps=5400)
        quantum_offsets = decode_offsets(bits)
        quantum_metrics = evaluate_schedule(quantum_offsets, snapshot)

        hybrid_offsets = hybrid_refine_offsets(quantum_offsets, snapshot, rounds=4)
        hybrid_metrics = evaluate_schedule(hybrid_offsets, snapshot)

        print("\n[ENERGY] quantum anneal:", round(e_q, 4))
        print("[TUNNEL]", {
            "attempts": tunnel_stats["tunnel_attempts"],
            "accepts": tunnel_stats["tunnel_accepts"],
            "accept_rate_pct": round(tunnel_stats["tunnel_accept_rate"], 2),
        })
        print("[METRICS] CLASSICAL_FIXED:", fixed_metrics)
        print("[METRICS] CLASSICAL_GREEDY:", greedy_metrics)
        print("[METRICS] QUANTUM_ANNEAL:", quantum_metrics)
        print("[METRICS] HYBRID:", hybrid_metrics)

        # Choose best for final comparison LED blink panel.
        ranked = [
            ("CLASSICAL_FIXED", fixed_offsets, fixed_metrics),
            ("CLASSICAL_GREEDY", greedy_offsets, greedy_metrics),
            ("QUANTUM_ANNEAL", quantum_offsets, quantum_metrics),
            ("HYBRID", hybrid_offsets, hybrid_metrics),
        ]
        ranked.sort(key=lambda x: (x[2]["congestion"], x[2]["total_wait"], x[2]["overlap"]))
        best_name, best_offsets, best_metrics = ranked[0]

        print("[BEST]", best_name)

        # Visual playback for presentation.
        play_schedule(fixed_offsets, "CLASSICAL_FIXED")
        play_schedule(greedy_offsets, "CLASSICAL_GREEDY")
        play_schedule(quantum_offsets, "QUANTUM_ANNEAL")
        play_schedule(hybrid_offsets, "HYBRID")

        # Comparison vs fixed-time baseline (deliverable-style KPI display).
        show_metric_blinks(fixed_metrics, best_metrics)

        # Winner pulse: 1=fixed,2=greedy,3=quantum,4=hybrid on all LEDs.
        winner_pulses = 1
        if best_name == "CLASSICAL_GREEDY":
            winner_pulses = 2
        elif best_name == "QUANTUM_ANNEAL":
            winner_pulses = 3
        elif best_name == "HYBRID":
            winner_pulses = 4
        blink_all(winner_pulses, on_ms=110, off_ms=90)

        time.sleep_ms(ROUND_DELAY_MS)


try:
    all_leds_off()
    blink_all(2)
    run_demo_forever()
except Exception as exc:
    all_leds_off()
    print("Demo stopped due to error:", exc)
