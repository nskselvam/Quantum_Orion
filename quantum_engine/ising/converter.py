from __future__ import annotations

from dataclasses import dataclass

from ..qubo.model import QuboModel


@dataclass
class IsingModel:
    h: list[float]
    j: list[list[float]]
    offset: float


def qubo_to_ising(model: QuboModel) -> IsingModel:
    size = model.variables
    h = [0.0 for _ in range(size)]
    j = [[0.0 for _ in range(size)] for _ in range(size)]
    offset = model.offset

    for row in range(size):
        h[row] += model.matrix[row][row] / 2.0
        # For x=(1+s)/2, the diagonal Qii*x_i contributes Qii/2 to the constant term.
        offset += model.matrix[row][row] / 2.0

        for column in range(row + 1, size):
            coupling = model.matrix[row][column]
            if coupling == 0.0:
                continue

            j[row][column] = coupling / 4.0
            j[column][row] = coupling / 4.0
            h[row] += coupling / 4.0
            h[column] += coupling / 4.0
            offset += coupling / 4.0

    return IsingModel(h=h, j=j, offset=offset)
