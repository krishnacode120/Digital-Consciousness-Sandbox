from __future__ import annotations

import colorsys
from typing import Dict

import numpy as np

TRAIT_NAMES = [
    "speed",
    "vision_radius",
    "aggression",
    "curiosity",
    "energy_efficiency",
    "reproduction_threshold",
    "communication_tendency",
    "hue",
    "movement_style",
    "toxicity_resistance",
    "sociality",
    "neural_complexity",
]

DNA_TRAITS = len(TRAIT_NAMES)
TRAIT_INDEX = {name: index for index, name in enumerate(TRAIT_NAMES)}

TRAIT_RANGES = np.array(
    [
        [0.25, 2.75],
        [7.0, 30.0],
        [0.0, 1.0],
        [0.0, 1.0],
        [0.35, 1.65],
        [45.0, 145.0],
        [0.0, 1.0],
        [0.0, 1.0],
        [0.0, 1.0],
        [0.0, 1.0],
        [0.0, 1.0],
        [0.0, 1.0],
    ],
    dtype=np.float32,
)

BASELINE = np.array(
    [1.1, 17.0, 0.22, 0.58, 1.0, 82.0, 0.34, 0.52, 0.5, 0.35, 0.42, 0.32],
    dtype=np.float32,
)


def _clip(dna: np.ndarray) -> np.ndarray:
    return np.clip(dna, TRAIT_RANGES[:, 0], TRAIT_RANGES[:, 1])


def random_dna(rng: np.random.Generator, count: int) -> np.ndarray:
    """Create a seeded population biased toward viability, with enough variance for speciation."""
    noise = rng.normal(0.0, 0.22, size=(count, DNA_TRAITS)).astype(np.float32)
    dna = BASELINE + noise
    dna[:, TRAIT_INDEX["speed"]] += rng.gamma(1.4, 0.28, count).astype(np.float32)
    dna[:, TRAIT_INDEX["vision_radius"]] += rng.normal(0.0, 4.2, count).astype(np.float32)
    dna[:, TRAIT_INDEX["reproduction_threshold"]] += rng.normal(0.0, 18.0, count).astype(np.float32)
    dna[:, TRAIT_INDEX["hue"]] = rng.random(count).astype(np.float32)
    return _clip(dna)


def mutate_dna(
    parent: np.ndarray,
    rng: np.random.Generator,
    mutation_rate: float,
) -> tuple[np.ndarray, float]:
    """Mutate inherited DNA with small drift plus rare disruptive leaps."""
    scale = np.array([0.12, 1.5, 0.055, 0.06, 0.08, 5.5, 0.06, 0.035, 0.06, 0.055, 0.06, 0.06])
    mask = rng.random(DNA_TRAITS) < mutation_rate
    child = parent.astype(np.float32).copy()
    child += mask * rng.normal(0.0, scale).astype(np.float32)

    if rng.random() < mutation_rate * 0.36:
        trait = int(rng.integers(0, DNA_TRAITS))
        child[trait] += rng.normal(0.0, scale[trait] * 4.0)

    child[TRAIT_INDEX["hue"]] = child[TRAIT_INDEX["hue"]] % 1.0
    clipped = _clip(child)
    distance = float(np.linalg.norm(clipped - parent) / DNA_TRAITS)
    return clipped.astype(np.float32), distance


def trait_dict(dna: np.ndarray) -> Dict[str, float]:
    return {name: round(float(dna[index]), 4) for index, name in enumerate(TRAIT_NAMES)}


def dna_to_color(dna: np.ndarray, health: float = 1.0, energy: float = 1.0) -> str:
    aggression = float(dna[TRAIT_INDEX["aggression"]])
    complexity = float(dna[TRAIT_INDEX["neural_complexity"]])
    hue = float(dna[TRAIT_INDEX["hue"]])
    saturation = min(0.95, 0.58 + aggression * 0.34 + complexity * 0.12)
    value = min(1.0, 0.48 + health * 0.24 + energy * 0.26)
    red, green, blue = colorsys.hsv_to_rgb(hue, saturation, value)
    return "#{:02x}{:02x}{:02x}".format(int(red * 255), int(green * 255), int(blue * 255))


def species_key(dna: np.ndarray, communication_band: int) -> tuple[int, int, int, int, int]:
    return (
        int(dna[TRAIT_INDEX["hue"]] * 6.0),
        int(dna[TRAIT_INDEX["aggression"]] * 2.0),
        int(dna[TRAIT_INDEX["energy_efficiency"]] * 1.2),
        int(dna[TRAIT_INDEX["sociality"]] * 2.0),
        int(communication_band),
    )
