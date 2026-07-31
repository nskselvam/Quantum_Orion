# Quantum Orion OS Kernel (Bootable)

This is a real kernel project (not HTML) with a Karniiix-style workflow:

- data exporter script to generate embedded kernel data
- setup script for one-shot install/build/run
- multiboot kernel + GRUB ISO + QEMU launch

It now includes optimization internals in-kernel:

- graph topology extracted from route data
- generated 21x21 QUBO matrix for route assignment
- simulated annealing run with live energy/bitstring updates

## What it is

- Freestanding x86 kernel in C + Assembly
- Multiboot-compliant entry point
- Custom linker script
- Bootable ISO image generation
- Runnable in QEMU

## Project structure

- `src/boot.s`: multiboot header, stack setup, kernel entry
- `src/kernel.c`: multi-panel kernel dashboard in VGA text mode
- `db_exporter.js`: generates `db_data.h` from project comparison artifacts
- `db_data.h`: embedded traffic benchmark records used by kernel at runtime
- `setup.sh`: one-shot setup/build/run helper
- `package.json`: node script metadata for exporter workflow
- `linker.ld`: memory layout and entry symbol
- `grub/grub.cfg`: boot menu config
- `Makefile`: Karniiix-style targets (`data`, `build`, `check`, `iso`, `run`)

## Prerequisites

Install required tools:

- `i686-elf-gcc` cross compiler (or equivalent)
- `grub-mkrescue` (or `i686-elf-grub-mkrescue`)
- `grub-file` (or `i686-elf-grub-file`)
- `xorriso`
- `qemu-system-i386`

On macOS, install with Homebrew:

```bash
brew install i686-elf-binutils i686-elf-gcc i686-elf-grub xorriso qemu
```

## Refresh Embedded Data

```bash
cd os/quantum_orion_kernel
make data
```

## Build

```bash
cd os/quantum_orion_kernel
make build
make check
```

## Build ISO

```bash
make iso
```

Output:

- `out/kernel.bin`
- `out/quantum_orion_os.iso`

## Run

```bash
make run
```

This boots the kernel in QEMU and shows:

- top status bar + live spinner
- professional hybrid-only KPI panel
- real city graph panel (21 nodes sourced from city graph metadata)
- annealing panel (live current and best energy)
- rotating hybrid route stream
- live 21x21 QUBO matrix window

The OS view is intentionally hybrid-only. Classical/quantum comparison wins are removed from the kernel dashboard.

## One-shot Script

```bash
bash setup.sh --iso
```

Options:

- `--run-only`: skip build and launch current artifact
- `--build-only`: build only
- `--iso`: build ISO then boot
- `--skip-data`: skip `db_exporter.js`

## Auto-boot from ESP32 connection

If you want the OS to boot automatically when the ESP32-S3 is plugged in, run the watcher on macOS:

```bash
bash /Users/sudharsans/Quantum_Orion/watch_esp32.sh
```

This watches for `/dev/cu.usbmodem*` and launches the Quantum Orion OS ISO in QEMU when the board is detected.

## Next kernel milestones

1. Add GDT + IDT initialization
2. Add keyboard interrupt handling
3. Add timer interrupt and basic scheduler tick
4. Add serial logging (`COM1`)
5. Add simple heap allocator (`kmalloc`)
6. Add syscall interface and user task model
7. Move from text mode to framebuffer graphics

## Note

This is intentionally a minimal but real kernel bootstrap so you can present an actual OS kernel foundation and extend it incrementally.
