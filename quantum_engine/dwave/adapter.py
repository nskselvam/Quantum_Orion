from __future__ import annotations

import importlib
from dataclasses import dataclass

from ..annealing.simulator import AnnealingResult, anneal
from ..ising.converter import qubo_to_ising
from ..qubo.generator import build_qubo
from ..qubo.model import QuboProblem


@dataclass
class DWaveAdapterResult:
    annealing_result: AnnealingResult
    backend: str = 'dwave'


def _solve_with_dwave_sdk(problem: QuboProblem) -> tuple[str, AnnealingResult] | None:
    try:
        dimod = importlib.import_module('dimod')
    except Exception:
        return None

    qubo_model = build_qubo(problem)
    bqm = dimod.BinaryQuadraticModel.empty(dimod.BINARY)

    for index in range(qubo_model.variables):
        bqm.add_variable(f'x_{index}', qubo_model.matrix[index][index])

    for row in range(qubo_model.variables):
        for column in range(row + 1, qubo_model.variables):
            coupling = qubo_model.matrix[row][column]
            if coupling != 0.0:
                bqm.add_interaction(f'x_{row}', f'x_{column}', coupling)

    bqm.offset += qubo_model.offset

    try:
        dwave_samplers = importlib.import_module('dwave.samplers')
        SimulatedAnnealingSampler = getattr(dwave_samplers, 'SimulatedAnnealingSampler', None)
        if SimulatedAnnealingSampler is None:
            return None

        sampleset = SimulatedAnnealingSampler().sample(bqm, num_reads=128)
        sample = sampleset.first.sample
        energy = float(sampleset.first.energy)
    except Exception:
        sampleset = dimod.ExactSolver().sample(bqm)
        sample = sampleset.first.sample
        energy = float(sampleset.first.energy)

    bitstring = [int(sample[f'x_{index}']) for index in range(qubo_model.variables)]
    return 'dwave-ocean', AnnealingResult(bitstring=bitstring, energy=energy, backend='dwave-ocean')


def solve(problem: QuboProblem) -> DWaveAdapterResult:
    sdk_result = _solve_with_dwave_sdk(problem)
    if sdk_result is not None:
        backend, annealing_result = sdk_result
        return DWaveAdapterResult(annealing_result=annealing_result, backend=backend)

    return DWaveAdapterResult(annealing_result=anneal(qubo_to_ising(build_qubo(problem))), backend='simulated-annealing')
