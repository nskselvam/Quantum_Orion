from __future__ import annotations

from dataclasses import dataclass
from itertools import product

from ..ising.converter import IsingModel


@dataclass
class AnnealingResult:
    bitstring: list[int]
    energy: float
    backend: str


def _spin_energy(model: IsingModel, spins: list[int]) -> float:
    energy = model.offset

    for index, spin in enumerate(spins):
        energy += model.h[index] * spin

    for row in range(len(spins)):
        for column in range(row + 1, len(spins)):
            energy += model.j[row][column] * spins[row] * spins[column]

    return energy


def _brute_force_minimize(model: IsingModel) -> AnnealingResult:
    best_spins: list[int] = []
    best_energy = float('inf')

    for assignment in product([-1, 1], repeat=len(model.h)):
        spins = list(assignment)
        energy = _spin_energy(model, spins)
        if energy < best_energy:
            best_energy = energy
            best_spins = spins

    return AnnealingResult(bitstring=[1 if spin > 0 else 0 for spin in best_spins], energy=best_energy, backend='simulated-annealing')


def _normalize_spins(initial_spins: list[int], size: int) -> list[int]:
    if len(initial_spins) != size:
        raise ValueError(f'initial_spins must contain {size} values.')

    return [1 if spin > 0 else -1 for spin in initial_spins]


def anneal(model: IsingModel, shots: int = 64, initial_spins: list[int] | None = None) -> AnnealingResult:
    if len(model.h) <= 12:
        return _brute_force_minimize(model)

    if initial_spins is not None:
        spins = _normalize_spins(initial_spins, len(model.h))
    else:
        spins = [1 if value <= 0.0 else -1 for value in model.h]

    best_energy = _spin_energy(model, spins)

    for _ in range(max(1, shots)):
        improved = False
        for index in range(len(spins)):
            flipped = spins[:]
            flipped[index] *= -1
            candidate_energy = _spin_energy(model, flipped)
            if candidate_energy < best_energy:
                spins = flipped
                best_energy = candidate_energy
                improved = True

        if not improved:
            break

    return AnnealingResult(bitstring=[1 if spin > 0 else 0 for spin in spins], energy=best_energy, backend='simulated-annealing')
