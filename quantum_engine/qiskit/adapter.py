from __future__ import annotations

import importlib
from dataclasses import dataclass
from typing import Any

from ..annealing.simulator import AnnealingResult, anneal
from ..ising.converter import qubo_to_ising
from ..qubo.generator import build_qubo
from ..qubo.model import QuboProblem


@dataclass
class QiskitAdapterResult:
    annealing_result: AnnealingResult
    backend: str = 'qiskit'


def _build_quadratic_program(problem: QuboProblem) -> tuple[Any, Any, Any] | None:
    try:
        qiskit_optimization = importlib.import_module('qiskit_optimization')
        qiskit_algorithms = importlib.import_module('qiskit_optimization.algorithms')
    except Exception:
        return None

    quadratic_program_cls = getattr(qiskit_optimization, 'QuadraticProgram', None)
    minimum_eigen_optimizer_cls = getattr(qiskit_algorithms, 'MinimumEigenOptimizer', None)
    if quadratic_program_cls is None or minimum_eigen_optimizer_cls is None:
        return None

    qubo_model = build_qubo(problem)
    quadratic_program = quadratic_program_cls()

    for index in range(qubo_model.variables):
        quadratic_program.binary_var(name=f'x_{index}')

    linear_terms = {f'x_{index}': qubo_model.matrix[index][index] for index in range(qubo_model.variables)}
    quadratic_terms = {
        (f'x_{row}', f'x_{column}'): qubo_model.matrix[row][column]
        for row in range(qubo_model.variables)
        for column in range(row + 1, qubo_model.variables)
        if qubo_model.matrix[row][column] != 0.0
    }
    quadratic_program.minimize(constant=qubo_model.offset, linear=linear_terms, quadratic=quadratic_terms)
    return quadratic_program, minimum_eigen_optimizer_cls, qubo_model


def _solve_with_qaoa_sdk(problem: QuboProblem) -> tuple[str, AnnealingResult] | None:
    quadratic_payload = _build_quadratic_program(problem)
    if quadratic_payload is None:
        return None

    quadratic_program, minimum_eigen_optimizer_cls, _qubo_model = quadratic_payload

    try:
        qiskit_algorithms_module = importlib.import_module('qiskit_algorithms')
        qaoa_cls = getattr(qiskit_algorithms_module, 'QAOA', None)
        optimizers_module = importlib.import_module('qiskit_algorithms.optimizers')
        cobyla_cls = getattr(optimizers_module, 'COBYLA', None)
        primitives_module = importlib.import_module('qiskit.primitives')

        sampler_cls = getattr(primitives_module, 'Sampler', None)
        sampler = sampler_cls() if sampler_cls is not None else None

        if sampler is None:
            statevector_sampler_cls = getattr(primitives_module, 'StatevectorSampler', None)
            sampler = statevector_sampler_cls() if statevector_sampler_cls is not None else None

        if qaoa_cls is None or cobyla_cls is None or sampler is None:
            return None

        qaoa = qaoa_cls(sampler=sampler, optimizer=cobyla_cls(maxiter=100), reps=1)
        optimizer = minimum_eigen_optimizer_cls(qaoa)
        result = optimizer.solve(quadratic_program)
        bitstring = [int(round(value)) for value in list(result.x)]
        return (
            'qaoa-sdk',
            AnnealingResult(bitstring=bitstring, energy=float(result.fval), backend='qaoa-sdk'),
        )
    except Exception:
        return None


def _solve_with_qiskit_sdk(problem: QuboProblem) -> tuple[str, AnnealingResult] | None:
    quadratic_payload = _build_quadratic_program(problem)
    if quadratic_payload is None:
        return None

    quadratic_program, minimum_eigen_optimizer_cls, _qubo_model = quadratic_payload

    try:
        qiskit_algorithms_module = importlib.import_module('qiskit_algorithms')
        solver_cls = getattr(qiskit_algorithms_module, 'NumPyMinimumEigensolver', None)
        if solver_cls is None:
            qiskit_algorithms_module = importlib.import_module('qiskit.algorithms')
            solver_cls = getattr(qiskit_algorithms_module, 'NumPyMinimumEigensolver', None)
        if solver_cls is None:
            return None
        solver = solver_cls()
    except Exception:
        return None

    optimizer = minimum_eigen_optimizer_cls(solver)
    result = optimizer.solve(quadratic_program)
    bitstring = [int(round(value)) for value in list(result.x)]

    return (
        'qiskit-sdk',
        AnnealingResult(bitstring=bitstring, energy=float(result.fval), backend='qiskit-sdk'),
    )


def solve(problem: QuboProblem) -> QiskitAdapterResult:
    if problem.route_mode.lower().strip() == 'qaoa':
        qaoa_result = _solve_with_qaoa_sdk(problem)
        if qaoa_result is not None:
            backend, annealing_result = qaoa_result
            return QiskitAdapterResult(annealing_result=annealing_result, backend=backend)

    sdk_result = _solve_with_qiskit_sdk(problem)
    if sdk_result is not None:
        backend, annealing_result = sdk_result
        return QiskitAdapterResult(annealing_result=annealing_result, backend=backend)

    return QiskitAdapterResult(annealing_result=anneal(qubo_to_ising(build_qubo(problem))), backend='simulated-annealing')
