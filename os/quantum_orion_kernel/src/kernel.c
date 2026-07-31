#include <stddef.h>
#include <stdint.h>

#include "../db_data.h"

#define VGA_WIDTH 80
#define VGA_HEIGHT 25
#define VGA_MEMORY ((volatile uint16_t*)0xB8000)

enum vga_color {
    VGA_BLACK = 0,
    VGA_BLUE = 1,
    VGA_GREEN = 2,
    VGA_CYAN = 3,
    VGA_RED = 4,
    VGA_MAGENTA = 5,
    VGA_BROWN = 6,
    VGA_LIGHT_GREY = 7,
    VGA_DARK_GREY = 8,
    VGA_LIGHT_BLUE = 9,
    VGA_LIGHT_GREEN = 10,
    VGA_LIGHT_CYAN = 11,
    VGA_LIGHT_RED = 12,
    VGA_LIGHT_MAGENTA = 13,
    VGA_YELLOW = 14,
    VGA_WHITE = 15,
};

static uint8_t g_bits[QUBO_N];
static uint8_t g_best_bits[QUBO_N];
static int32_t g_current_energy = 0;
static int32_t g_best_energy = 0;
static uint32_t g_anneal_steps = 0;
static uint32_t g_rng_state = 0x9E3779B9U;
static int g_inited = 0;

#define TRACE_LEN 64
static int32_t g_energy_trace[TRACE_LEN];
static uint32_t g_trace_head = 0;

enum detail_view {
    VIEW_QUBO_PAGED = 0,
    VIEW_GRAPH_ADJ = 1,
    VIEW_ANNEAL_TRACE = 2,
    VIEW_PERF_COMPARE = 3,
};

static inline uint16_t vga_entry(char c, uint8_t fg, uint8_t bg) {
    return (uint16_t)c | (uint16_t)(((bg << 4U) | fg) << 8U);
}

static uint32_t rng_next(void) {
    uint32_t x = g_rng_state;
    x ^= x << 13;
    x ^= x >> 17;
    x ^= x << 5;
    g_rng_state = x;
    return x;
}

static uint32_t hash32(uint32_t a, uint32_t b, uint32_t c) {
    uint32_t x = a * 374761393U + b * 668265263U + c * 2246822519U;
    x ^= x >> 13;
    x *= 1274126177U;
    x ^= x >> 16;
    return x;
}

static int32_t signed_jitter(uint32_t frame, uint32_t a, uint32_t b, int32_t amplitude) {
    uint32_t h = hash32(frame, a, b);
    int32_t span = amplitude * 2 + 1;
    return (int32_t)(h % (uint32_t)span) - amplitude;
}

static void putc_xy(int x, int y, char c, uint8_t fg, uint8_t bg) {
    if (x < 0 || x >= VGA_WIDTH || y < 0 || y >= VGA_HEIGHT) {
        return;
    }
    VGA_MEMORY[y * VGA_WIDTH + x] = vga_entry(c, fg, bg);
}

static void puts_xy(int x, int y, const char* s, uint8_t fg, uint8_t bg) {
    int col = x;
    for (size_t i = 0; s[i] != '\0'; i++) {
        putc_xy(col++, y, s[i], fg, bg);
    }
}

static void clear_screen(uint8_t fg, uint8_t bg) {
    for (int y = 0; y < VGA_HEIGHT; y++) {
        for (int x = 0; x < VGA_WIDTH; x++) {
            putc_xy(x, y, ' ', fg, bg);
        }
    }
}

static void draw_box(int x, int y, int w, int h, uint8_t fg, uint8_t bg) {
    for (int i = 0; i < w; i++) {
        putc_xy(x + i, y, '-', fg, bg);
        putc_xy(x + i, y + h - 1, '-', fg, bg);
    }
    for (int j = 0; j < h; j++) {
        putc_xy(x, y + j, '|', fg, bg);
        putc_xy(x + w - 1, y + j, '|', fg, bg);
    }
    putc_xy(x, y, '+', fg, bg);
    putc_xy(x + w - 1, y, '+', fg, bg);
    putc_xy(x, y + h - 1, '+', fg, bg);
    putc_xy(x + w - 1, y + h - 1, '+', fg, bg);
}

static void u32_to_dec(uint32_t value, char* out) {
    char tmp[12];
    int idx = 0;
    if (value == 0U) {
        out[0] = '0';
        out[1] = '\0';
        return;
    }

    while (value > 0U) {
        tmp[idx++] = (char)('0' + (value % 10U));
        value /= 10U;
    }

    for (int i = 0; i < idx; i++) {
        out[i] = tmp[idx - 1 - i];
    }
    out[idx] = '\0';
}

static void i32_to_dec(int32_t value, char* out) {
    if (value < 0) {
        out[0] = '-';
        u32_to_dec((uint32_t)(-value), out + 1);
        return;
    }
    u32_to_dec((uint32_t)value, out);
}

static int str_len(const char* s) {
    int n = 0;
    while (s[n] != '\0') n++;
    return n;
}

static void write_metric_u32(int x, int y, const char* label, uint32_t value, const char* suffix) {
    char num[12];
    const char* p;
    int col = x;
    u32_to_dec(value, num);
    puts_xy(col, y, label, VGA_LIGHT_CYAN, VGA_BLACK);
    p = label;
    while (p[0] != '\0') {
        p++;
        col++;
    }
    puts_xy(col, y, num, VGA_WHITE, VGA_BLACK);
    p = num;
    while (p[0] != '\0') {
        p++;
        col++;
    }
    puts_xy(col, y, suffix, VGA_LIGHT_GREY, VGA_BLACK);
}

static void write_metric_i32(int x, int y, const char* label, int32_t value, const char* suffix) {
    char num[16];
    const char* p;
    int col = x;
    i32_to_dec(value, num);
    puts_xy(col, y, label, VGA_LIGHT_CYAN, VGA_BLACK);
    p = label;
    while (p[0] != '\0') {
        p++;
        col++;
    }
    puts_xy(col, y, num, VGA_WHITE, VGA_BLACK);
    p = num;
    while (p[0] != '\0') {
        p++;
        col++;
    }
    puts_xy(col, y, suffix, VGA_LIGHT_GREY, VGA_BLACK);
}

static int32_t qubo_live_value(int i, int j, uint32_t frame) {
    int32_t base = g_qubo_base[i][j];
    int32_t amp = (i == j) ? 11 : 6;
    return base + signed_jitter(frame, (uint32_t)i, (uint32_t)j, amp);
}

static int32_t qubo_energy_for_bits(const uint8_t* bits, uint32_t frame) {
    int32_t e = 0;
    for (int i = 0; i < QUBO_N; i++) {
        if (bits[i] == 0U) continue;
        for (int j = 0; j < QUBO_N; j++) {
            if (bits[j] == 0U) continue;
            e += qubo_live_value(i, j, frame);
        }
    }
    return e;
}

static void init_anneal_state(void) {
    for (int i = 0; i < QUBO_N; i++) {
        char c = ANNEAL_INIT_BITS[i];
        g_bits[i] = (c == '1') ? 1U : 0U;
        g_best_bits[i] = g_bits[i];
    }
    g_current_energy = qubo_energy_for_bits(g_bits, 0U);
    g_best_energy = g_current_energy;
    g_anneal_steps = ANNEAL_INIT_STEPS;
}

static void anneal_update(uint32_t frame, int iterations) {
    for (int it = 0; it < iterations; it++) {
        int idx = (int)(rng_next() % QUBO_N);
        uint8_t prev = g_bits[idx];
        int32_t old_e = g_current_energy;

        g_bits[idx] = (uint8_t)(1U - g_bits[idx]);
        int32_t new_e = qubo_energy_for_bits(g_bits, frame);
        int32_t delta = new_e - old_e;

        if (delta <= 0) {
            g_current_energy = new_e;
        } else {
            uint32_t cooling = (g_anneal_steps < 15000U) ? (15000U - g_anneal_steps) : 20U;
            uint32_t chance = (cooling * 12U) / (uint32_t)(delta + 1);
            if (chance > 1023U) chance = 1023U;
            if ((rng_next() & 1023U) < chance) {
                g_current_energy = new_e;
            } else {
                g_bits[idx] = prev;
            }
        }

        if (g_current_energy < g_best_energy) {
            g_best_energy = g_current_energy;
            for (int i = 0; i < QUBO_N; i++) g_best_bits[i] = g_bits[i];
        }

        g_anneal_steps++;
    }
}

static void write_bits(int x, int y, const uint8_t* bits, int count, uint8_t fg, uint8_t bg) {
    for (int i = 0; i < count; i++) {
        putc_xy(x + i, y, bits[i] ? '1' : '0', fg, bg);
    }
}

static void write_fixed_i32(int x, int y, int32_t value, int width, uint8_t fg, uint8_t bg) {
    char num[16];
    int len;
    int pad;
    i32_to_dec(value, num);
    len = str_len(num);
    if (len > width) len = width;
    pad = width - len;
    for (int i = 0; i < pad; i++) putc_xy(x + i, y, ' ', fg, bg);
    for (int i = 0; i < len; i++) putc_xy(x + pad + i, y, num[i], fg, bg);
}

static void trace_push(int32_t e) {
    g_energy_trace[g_trace_head % TRACE_LEN] = e;
    g_trace_head++;
}

static uint32_t min_u32(uint32_t a, uint32_t b) {
    return (a < b) ? a : b;
}

static void render_qubo_paged_view(int x, int y, int w, int h, uint32_t frame) {
    (void)w;
    uint32_t page_rows = 7U;
    uint32_t page_cols = 7U;
    uint32_t max_row_off = QUBO_N - page_rows;
    uint32_t max_col_off = QUBO_N - page_cols;
    uint32_t row_off = (frame / 4U) % (max_row_off + 1U);
    uint32_t col_off = (frame / 5U) % (max_col_off + 1U);

    puts_xy(x + 1, y + 1, "FULL 21x21 QUBO PAGED", VGA_YELLOW, VGA_BLACK);
    write_metric_u32(x + 28, y + 1, "rOff:", row_off, "");
    write_metric_u32(x + 38, y + 1, "cOff:", col_off, "");

    for (uint32_t c = 0; c < page_cols; c++) {
        uint32_t qcol = col_off + c;
        write_metric_u32(x + 8 + (int)(c * 9U), y + 2, "c", qcol, "");
    }

    for (uint32_t r = 0; r < page_rows; r++) {
        uint32_t qrow = row_off + r;
        int yy = y + 3 + (int)r;
        write_metric_u32(x + 1, yy, "r", qrow, "");
        for (uint32_t c = 0; c < page_cols; c++) {
            uint32_t qcol = col_off + c;
            int32_t val = qubo_live_value((int)qrow, (int)qcol, frame);
            write_fixed_i32(x + 8 + (int)(c * 9U), yy, val, 8, VGA_WHITE, VGA_BLACK);
        }
    }

    puts_xy(x + 1, y + h - 2, "Shows sliding 7x7 window from 21x21 QUBO base matrix", VGA_DARK_GREY, VGA_BLACK);
}

static void render_graph_adjacency_view(int x, int y, int w, int h, uint32_t frame) {
    (void)w;
    uint32_t node = frame % GRAPH_NODE_COUNT;
    uint32_t shown = 0;

    puts_xy(x + 1, y + 1, "GRAPH ADJACENCY VIEW", VGA_YELLOW, VGA_BLACK);
    puts_xy(x + 1, y + 2, "Center Node:", VGA_LIGHT_CYAN, VGA_BLACK);
    puts_xy(x + 14, y + 2, g_graph_nodes[node].node_id, VGA_WHITE, VGA_BLACK);
    write_metric_i32(x + 24, y + 2, "latE6:", g_graph_nodes[node].lat_e6, "");
    write_metric_i32(x + 44, y + 2, "lonE6:", g_graph_nodes[node].lon_e6, "");

    puts_xy(x + 1, y + 4, "Outgoing Edges (to, live-weight)", VGA_LIGHT_GREEN, VGA_BLACK);
    for (uint32_t i = 0; i < GRAPH_EDGE_COUNT && shown < 7U; i++) {
        const GraphEdgeRec* e = &g_graph_edges[i];
        if (e->from_idx != node) continue;
        int yy = y + 5 + (int)shown;
        puts_xy(x + 2, yy, "->", VGA_LIGHT_CYAN, VGA_BLACK);
        puts_xy(x + 5, yy, g_graph_nodes[e->to_idx].node_id, VGA_WHITE, VGA_BLACK);
        write_metric_i32(x + 16, yy, "w:", e->weight + signed_jitter(frame, e->from_idx, e->to_idx, 3), "");
        shown++;
    }
    if (shown == 0U) {
        puts_xy(x + 2, y + 5, "No outgoing edge in current slice", VGA_DARK_GREY, VGA_BLACK);
    }

    puts_xy(x + 36, y + 4, "Adj Mini (5x5)", VGA_LIGHT_GREEN, VGA_BLACK);
    for (uint32_t r = 0; r < 5U; r++) {
        for (uint32_t c = 0; c < 5U; c++) {
            uint32_t rr = (node + r) % GRAPH_NODE_COUNT;
            uint32_t cc = (node + c) % GRAPH_NODE_COUNT;
            char ch = '.';
            for (uint32_t k = 0; k < GRAPH_EDGE_COUNT; k++) {
                if (g_graph_edges[k].from_idx == rr && g_graph_edges[k].to_idx == cc) {
                    ch = '#';
                    break;
                }
            }
            putc_xy(x + 39 + (int)(c * 2U), y + 6 + (int)r, ch, (ch == '#') ? VGA_YELLOW : VGA_DARK_GREY, VGA_BLACK);
        }
    }

    write_metric_u32(x + 1, y + h - 2, "NodeIdx:", node, "");
    puts_xy(x + 18, y + h - 2, "Auto-rotates across all nodes", VGA_DARK_GREY, VGA_BLACK);
}

static void render_anneal_trace_view(int x, int y, int w, int h, uint32_t frame) {
    (void)frame;
    int32_t e_min = g_best_energy;
    int32_t e_max = g_best_energy;
    uint32_t count = min_u32(g_trace_head, TRACE_LEN);

    puts_xy(x + 1, y + 1, "ANNEALING TRACE TIMELINE", VGA_YELLOW, VGA_BLACK);
    write_metric_u32(x + 1, y + 2, "Steps:", g_anneal_steps, "");
    write_metric_i32(x + 16, y + 2, "Current:", g_current_energy, "");
    write_metric_i32(x + 35, y + 2, "Best:", g_best_energy, "");

    for (uint32_t i = 0; i < count; i++) {
        int32_t v = g_energy_trace[i];
        if (v < e_min) e_min = v;
        if (v > e_max) e_max = v;
    }
    if (e_max == e_min) e_max = e_min + 1;

    puts_xy(x + 1, y + 4, "Energy trend (newest at right):", VGA_LIGHT_GREEN, VGA_BLACK);
    int graph_w = w - 4;
    int graph_y = y + 6;
    int graph_h = h - 9;

    for (int gx = 0; gx < graph_w; gx++) {
        uint32_t idx = 0;
        int32_t v;
        int bar_h;
        if (count == 0U) continue;
        idx = (g_trace_head + TRACE_LEN - count + (uint32_t)gx * count / (uint32_t)graph_w) % TRACE_LEN;
        v = g_energy_trace[idx];
        bar_h = ((v - e_min) * graph_h) / (e_max - e_min);
        if (bar_h < 0) bar_h = 0;
        if (bar_h > graph_h) bar_h = graph_h;
        for (int gy = 0; gy <= bar_h; gy++) {
            putc_xy(x + 2 + gx, graph_y + graph_h - gy, '*', VGA_CYAN, VGA_BLACK);
        }
    }

    write_metric_i32(x + 1, y + h - 2, "Emin:", e_min, "");
    write_metric_i32(x + 20, y + h - 2, "Emax:", e_max, "");
    puts_xy(x + 40, y + h - 2, "Bitstring preview:", VGA_DARK_GREY, VGA_BLACK);
    write_bits(x + 58, y + h - 2, g_bits, 18, VGA_WHITE, VGA_BLACK);
}

static void render_perf_compare_view(int x, int y, int w, int h, uint32_t frame) {
    (void)w;
    (void)h;
    (void)frame;
    int classical_idx = 0;
    int best_eff_idx = 0;

    for (int i = 0; i < MODE_METRIC_COUNT; i++) {
        if (g_mode_metrics[i].mode[0] == 'c') {
            classical_idx = i;
        }
        if (g_mode_metrics[i].efficiency_x10000 > g_mode_metrics[best_eff_idx].efficiency_x10000) {
            best_eff_idx = i;
        }
    }

    const ModeMetricRec* base = &g_mode_metrics[classical_idx];
    puts_xy(x + 1, y + 1, "PERFORMANCE COMPARISON", VGA_YELLOW, VGA_BLACK);
    puts_xy(x + 1, y + 2, "Mode       Rank  Travel(s)  Cong(x1000)  CO2(g)  Eff(x1e4)  Exec(ms)", VGA_LIGHT_GREEN, VGA_BLACK);

    for (int i = 0; i < MODE_METRIC_COUNT; i++) {
        const ModeMetricRec* mm = &g_mode_metrics[i];
        int yy = y + 3 + i;
        uint8_t mode_color = (i == best_eff_idx) ? VGA_YELLOW : VGA_WHITE;
        int32_t dyn_travel = (int32_t)mm->travel_s + signed_jitter(frame, (uint32_t)(i + 1), 17U, 3);
        int32_t dyn_cong = (int32_t)mm->congestion_x1000 + signed_jitter(frame, (uint32_t)(i + 1), 23U, 5);
        int32_t dyn_co2 = (int32_t)mm->co2_g + signed_jitter(frame, (uint32_t)(i + 1), 31U, 6);

        if (dyn_travel < 1) dyn_travel = 1;
        if (dyn_cong < 0) dyn_cong = 0;
        if (dyn_co2 < 1) dyn_co2 = 1;

        puts_xy(x + 1, yy, mm->mode, mode_color, VGA_BLACK);
        write_metric_u32(x + 12, yy, "", mm->rank, "");
        write_metric_i32(x + 18, yy, "", dyn_travel, "");
        write_metric_i32(x + 29, yy, "", dyn_cong, "");
        write_metric_i32(x + 43, yy, "", dyn_co2, "");
        write_metric_u32(x + 52, yy, "", mm->efficiency_x10000, "");
        write_metric_u32(x + 63, yy, "", mm->execution_ms_x10 / 10U, "");
    }

    puts_xy(x + 1, y + 6, "Delta vs classical (negative is better for Travel/Cong/CO2)", VGA_LIGHT_CYAN, VGA_BLACK);
    for (int i = 0; i < MODE_METRIC_COUNT; i++) {
        const ModeMetricRec* mm = &g_mode_metrics[i];
        int yy = y + 7 + i;
        int32_t d_travel = (int32_t)mm->travel_s - (int32_t)base->travel_s;
        int32_t d_cong = (int32_t)mm->congestion_x1000 - (int32_t)base->congestion_x1000;
        int32_t d_co2 = (int32_t)mm->co2_g - (int32_t)base->co2_g;
        int32_t d_eff = (int32_t)mm->efficiency_x10000 - (int32_t)base->efficiency_x10000;

        puts_xy(x + 1, yy, mm->mode, VGA_LIGHT_GREY, VGA_BLACK);
        write_metric_i32(x + 11, yy, "dT:", d_travel, "");
        write_metric_i32(x + 23, yy, "dC:", d_cong, "");
        write_metric_i32(x + 37, yy, "dCO2:", d_co2, "");
        write_metric_i32(x + 53, yy, "dEff:", d_eff, "");
    }
}

static void compute_live_kpis(
    uint32_t frame,
    uint32_t* travel_s,
    uint32_t* congestion_x1000,
    uint32_t* co2_g,
    uint32_t* efficiency_x10000
) {
    uint32_t travel_acc = 0;
    uint32_t cong_acc = 0;
    uint32_t co2_acc = 0;

    for (uint32_t i = 0; i < NROUTES; i++) {
        const TrafficRouteRec* r = &g_routes[i];
        int32_t t = (int32_t)r->travel_time_s + signed_jitter(frame, i, 1U, 5);
        int32_t c = (int32_t)r->congestion_x1000 + signed_jitter(frame, i, 2U, 10);
        int32_t e = (int32_t)r->emission_co2_g + signed_jitter(frame, i, 3U, 7);
        if (t < 1) t = 1;
        if (c < 0) c = 0;
        if (e < 1) e = 1;
        travel_acc += (uint32_t)t;
        cong_acc += (uint32_t)c;
        co2_acc += (uint32_t)e;
    }

    *travel_s = travel_acc;
    *congestion_x1000 = cong_acc / NROUTES;
    *co2_g = co2_acc;

    int32_t eff = (int32_t)DB_EFF_X10000 + signed_jitter(frame, 31U, 7U, 220);
    if (eff < 1000) eff = 1000;
    if (eff > 9900) eff = 9900;
    *efficiency_x10000 = (uint32_t)eff;
}

static void busy_wait(uint32_t cycles) {
    for (volatile uint32_t i = 0; i < cycles; i++) {
    }
}

static void render_dashboard(uint32_t frame) {
    const char spinner[] = {'|', '/', '-', '\\'};

    uint32_t live_travel = 0;
    uint32_t live_cong = 0;
    uint32_t live_co2 = 0;
    uint32_t live_eff = 0;
    compute_live_kpis(frame, &live_travel, &live_cong, &live_co2, &live_eff);

    clear_screen(VGA_LIGHT_GREY, VGA_BLACK);

    for (int x = 0; x < VGA_WIDTH; x++) putc_xy(x, 0, ' ', VGA_WHITE, VGA_BLUE);
    puts_xy(2, 0, "Quantum Orion OS  HYBRID CONTROL KERNEL", VGA_YELLOW, VGA_BLUE);
    puts_xy(66, 0, "LIVE", VGA_LIGHT_GREEN, VGA_BLUE);
    putc_xy(79, 0, spinner[frame & 3U], VGA_YELLOW, VGA_BLUE);

    draw_box(1, 2, 26, 9, VGA_LIGHT_CYAN, VGA_BLACK);
    puts_xy(3, 2, "SYSTEM KPI", VGA_LIGHT_GREEN, VGA_BLACK);
    write_metric_u32(3, 4, "Vehicles: ", DB_ACTIVE_VEHICLES, "");
    write_metric_u32(3, 5, "Travel(s):", live_travel, "");
    write_metric_u32(3, 6, "Cong(x1000):", live_cong, "");
    write_metric_u32(3, 7, "CO2(g):", live_co2, "");
    write_metric_u32(3, 8, "Eff(x10000):", live_eff, "");

    draw_box(28, 2, 25, 9, VGA_LIGHT_MAGENTA, VGA_BLACK);
    puts_xy(30, 2, "REAL GRAPH", VGA_YELLOW, VGA_BLACK);
    write_metric_u32(30, 4, "Nodes: ", GRAPH_NODE_COUNT, "");
    write_metric_u32(30, 5, "Edges: ", GRAPH_EDGE_COUNT, "");
    if (GRAPH_EDGE_COUNT > 0) {
        const GraphEdgeRec* e0 = &g_graph_edges[frame % GRAPH_EDGE_COUNT];
        uint32_t w0 = (uint32_t)((int32_t)e0->weight + signed_jitter(frame, e0->from_idx, e0->to_idx, 3));
        puts_xy(30, 6, g_graph_nodes[e0->from_idx].node_id, VGA_WHITE, VGA_BLACK);
        puts_xy(34, 6, "->", VGA_LIGHT_CYAN, VGA_BLACK);
        puts_xy(37, 6, g_graph_nodes[e0->to_idx].node_id, VGA_WHITE, VGA_BLACK);
        write_metric_u32(42, 6, "w:", w0, "");
    }
    if (GRAPH_EDGE_COUNT > 1) {
        const GraphEdgeRec* e1 = &g_graph_edges[(frame + 7U) % GRAPH_EDGE_COUNT];
        uint32_t w1 = (uint32_t)((int32_t)e1->weight + signed_jitter(frame, e1->from_idx, e1->to_idx, 3));
        puts_xy(30, 7, g_graph_nodes[e1->from_idx].node_id, VGA_WHITE, VGA_BLACK);
        puts_xy(34, 7, "->", VGA_LIGHT_CYAN, VGA_BLACK);
        puts_xy(37, 7, g_graph_nodes[e1->to_idx].node_id, VGA_WHITE, VGA_BLACK);
        write_metric_u32(42, 7, "w:", w1, "");
    }
    puts_xy(30, 8, "Mode: hybrid", VGA_LIGHT_GREEN, VGA_BLACK);

    draw_box(54, 2, 25, 9, VGA_LIGHT_BLUE, VGA_BLACK);
    puts_xy(56, 2, "ANNEALING", VGA_YELLOW, VGA_BLACK);
    write_metric_u32(56, 4, "Steps: ", g_anneal_steps, "");
    write_metric_i32(56, 5, "Curr E: ", g_current_energy, "");
    write_metric_i32(56, 6, "Best E: ", g_best_energy, "");
    puts_xy(56, 7, "Bits:", VGA_LIGHT_CYAN, VGA_BLACK);
    write_bits(62, 7, g_bits, 17, VGA_WHITE, VGA_BLACK);
    write_metric_u32(56, 8, "QUBO N: ", QUBO_N, "");

    draw_box(1, 12, 78, 12, VGA_LIGHT_MAGENTA, VGA_BLACK);
    {
        uint32_t view = (frame / 90U) % 4U;
        puts_xy(3, 12, "VIEW:", VGA_LIGHT_CYAN, VGA_BLACK);
        puts_xy(9, 12, (view == VIEW_QUBO_PAGED) ? "QUBO PAGED" : (view == VIEW_GRAPH_ADJ) ? "GRAPH ADJ" : (view == VIEW_ANNEAL_TRACE) ? "ANNEAL TRACE" : "PERF COMPARE", VGA_YELLOW, VGA_BLACK);
        puts_xy(26, 12, "[1] QUBO [2] GRAPH [3] TRACE [4] COMP", VGA_DARK_GREY, VGA_BLACK);

        if (view == VIEW_QUBO_PAGED) {
            render_qubo_paged_view(2, 12, 76, 11, frame);
        } else if (view == VIEW_GRAPH_ADJ) {
            render_graph_adjacency_view(2, 12, 76, 11, frame);
        } else if (view == VIEW_ANNEAL_TRACE) {
            render_anneal_trace_view(2, 12, 76, 11, frame);
        } else {
            render_perf_compare_view(2, 12, 76, 11, frame);
        }
    }

    puts_xy(2, 24, "Classical vs Quantum vs Hybrid | Real graph | QUBO+annealing live", VGA_DARK_GREY, VGA_BLACK);
}

void kernel_main(void) {
    uint32_t frame = 0;
    if (!g_inited) {
        init_anneal_state();
        g_inited = 1;
    }

    while (1) {
        anneal_update(frame, 72);
        trace_push(g_current_energy);
        render_dashboard(frame++);
        busy_wait(15000000U);
    }
}
