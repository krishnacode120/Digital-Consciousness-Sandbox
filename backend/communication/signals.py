from __future__ import annotations

import numpy as np


class SignalPool:
    def __init__(self, capacity: int, width: float, height: float) -> None:
        self.capacity = capacity
        self.width = width
        self.height = height
        self.active = np.zeros(capacity, dtype=bool)
        self.position = np.zeros((capacity, 2), dtype=np.float32)
        self.strength = np.zeros(capacity, dtype=np.float32)
        self.frequency = np.zeros(capacity, dtype=np.float32)
        self.hue = np.zeros(capacity, dtype=np.float32)
        self.radius = np.zeros(capacity, dtype=np.float32)
        self.age = np.zeros(capacity, dtype=np.float32)
        self.species = np.zeros(capacity, dtype=np.int32)
        self._cursor = 0

    def reset(self) -> None:
        self.active[:] = False
        self._cursor = 0

    def emit(
        self,
        position: np.ndarray,
        species: int,
        strength: float,
        frequency: float,
        hue: float,
        radius: float,
    ) -> None:
        slot = self._cursor
        self._cursor = (self._cursor + 1) % self.capacity
        self.active[slot] = True
        self.position[slot] = position
        self.strength[slot] = np.clip(strength, 0.05, 1.0)
        self.frequency[slot] = frequency % 1.0
        self.hue[slot] = hue % 1.0
        self.radius[slot] = np.clip(radius, 5.0, 34.0)
        self.age[slot] = 0.0
        self.species[slot] = species

    def step(self, dt: float) -> None:
        indices = self.active
        self.age[indices] += dt
        self.radius[indices] += dt * (2.0 + self.frequency[indices] * 3.0)
        self.strength[indices] *= np.float32(0.965 ** max(dt, 0.1))
        self.active &= (self.strength > 0.025) & (self.age < 16.0)

    def influence_at(self, point: np.ndarray, species: int, radius: float) -> tuple[np.ndarray, float]:
        active = np.where(self.active)[0]
        if active.size == 0:
            return np.zeros(2, dtype=np.float32), 0.0

        delta = self.position[active] - point
        delta[:, 0] = (delta[:, 0] + self.width / 2) % self.width - self.width / 2
        delta[:, 1] = (delta[:, 1] + self.height / 2) % self.height - self.height / 2
        dist = np.linalg.norm(delta, axis=1) + 1e-4
        mask = dist < np.maximum(self.radius[active], radius * 0.42)
        if not np.any(mask):
            return np.zeros(2, dtype=np.float32), 0.0

        chosen = active[mask]
        chosen_delta = delta[mask]
        chosen_dist = dist[mask]
        affinity = np.where(self.species[chosen] == species, 1.0, -0.35)
        weights = (self.strength[chosen] / chosen_dist) * affinity
        vector = (chosen_delta * weights[:, None]).sum(axis=0)
        magnitude = float(np.clip(np.abs(weights).sum(), 0.0, 1.0))
        norm = np.linalg.norm(vector)
        if norm > 0:
            vector = vector / norm
        return vector.astype(np.float32), magnitude

    def snapshot(self, limit: int = 220) -> list[dict]:
        active = np.where(self.active)[0]
        if active.size > limit:
            active = active[np.argsort(self.strength[active])[-limit:]]
        return [
            {
                "x": round(float(self.position[index, 0]), 3),
                "y": round(float(self.position[index, 1]), 3),
                "strength": round(float(self.strength[index]), 4),
                "frequency": round(float(self.frequency[index]), 4),
                "hue": round(float(self.hue[index]), 4),
                "radius": round(float(self.radius[index]), 3),
                "species": int(self.species[index]),
            }
            for index in active
        ]
