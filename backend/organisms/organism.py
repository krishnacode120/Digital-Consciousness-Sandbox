from __future__ import annotations

from dataclasses import dataclass, field


@dataclass
class Organism:
    id: int
    position: tuple[float, float]
    velocity: tuple[float, float]
    energy: float
    age: float
    health: float
    dna: dict[str, float]
    brain: dict[str, float]
    memory: dict[str, object]
    species: int
    mutation_rate: float
    communication_signal: dict[str, float] = field(default_factory=dict)
