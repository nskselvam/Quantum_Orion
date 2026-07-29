# quantum_engine

Native Python quantum optimization pipeline for Quantum Orion.

Provided modules:

- `qubo/` - QUBO problem and matrix generation
- `ising/` - QUBO to Ising conversion
- `annealing/` - simulated annealing engine
- `decoder/` - route decoding from quantum bitstrings
- `qiskit/` - optional Qiskit adapter
- `dwave/` - optional D-Wave adapter
- `optimizer.py` - high-level solver used by Django

The current implementation works without external quantum SDKs by falling back to a deterministic simulated annealer.

When available, the adapters will use:

- Qiskit `qiskit_optimization` + `qiskit_algorithms` for exact/minimum-eigen solves
- D-Wave Ocean `dimod` + `neal` for binary quadratic model sampling