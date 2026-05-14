from __future__ import annotations

from dataclasses import dataclass

import numpy as np


@dataclass
class ActiveEvent:
    name: str
    kind: str
    ticks_remaining: int
    intensity: float
    x: float
    y: float


class World:
    def __init__(
        self,
        width: float,
        height: float,
        food_capacity: int,
        rng: np.random.Generator,
    ) -> None:
        self.width = float(width)
        self.height = float(height)
        self.food_capacity = int(food_capacity)
        self.rng = rng
        self.time = 0.0
        self.temperature_bias = 0.0
        self.toxicity_bias = 0.0
        self.food_bias = 1.0
        self.weather = "ion calm"
        self.active_event: ActiveEvent | None = None
        self.event_log: list[dict] = []
        self.food_position = np.zeros((food_capacity, 2), dtype=np.float32)
        self.food_energy = np.zeros(food_capacity, dtype=np.float32)
        self.food_active = np.zeros(food_capacity, dtype=bool)
        self.reset_food(initial=True)

    def reset_food(self, initial: bool = False) -> None:
        target = self.food_capacity if initial else int(self.food_capacity * 0.58)
        self.food_active[:target] = True
        self.food_active[target:] = False
        self.food_position[:target, 0] = self.rng.random(target) * self.width
        self.food_position[:target, 1] = self.rng.random(target) * self.height
        self.food_energy[:target] = self.rng.uniform(7.0, 24.0, target).astype(np.float32)

    @property
    def day_phase(self) -> float:
        return float((np.sin(self.time / 320.0) + 1.0) * 0.5)

    def step(self, dt: float, tick: int) -> None:
        self.time += dt
        self.temperature_bias *= 0.999
        self.toxicity_bias *= 0.998
        self.food_bias = 1.0 + (self.food_bias - 1.0) * 0.995

        if self.active_event is not None:
            self.active_event.ticks_remaining -= 1
            self._apply_ongoing_event_effects(dt)
            if self.active_event.ticks_remaining <= 0:
                self.active_event = None
                self.weather = "ion calm"

        if tick > 0 and tick % 620 == 0 and self.rng.random() < 0.72:
            self.trigger_random_event(tick)

        self._regenerate_food()

    def _apply_ongoing_event_effects(self, dt: float) -> None:
        """Apply per-tick effects for active world events."""
        if self.active_event is None:
            return
        event = self.active_event
        if event.kind == "virus":
            # Virus slowly increases toxicity and suppresses food growth
            self.toxicity_bias += 0.0008 * event.intensity * dt
            self.food_bias = max(0.35, self.food_bias - 0.001 * event.intensity * dt)
        elif event.kind == "meteor" and event.ticks_remaining > 140:
            # Early meteor phase: destroy nearby food
            food_active = np.where(self.food_active)[0]
            if food_active.size > 0:
                delta = self.food_position[food_active] - np.array(
                    [[event.x, event.y]], dtype=np.float32
                )
                delta[:, 0] = (
                    (delta[:, 0] + self.width / 2) % self.width - self.width / 2
                )
                delta[:, 1] = (
                    (delta[:, 1] + self.height / 2) % self.height - self.height / 2
                )
                distance = np.linalg.norm(delta, axis=1)
                blast_radius = self.width * 0.12 * event.intensity
                hit = food_active[distance < blast_radius]
                if hit.size > 0:
                    destroy_count = min(hit.size, max(1, int(hit.size * 0.06)))
                    destroy = self.rng.choice(hit, size=destroy_count, replace=False)
                    self.food_active[destroy] = False

    def _regenerate_food(self) -> None:
        active_count = int(np.count_nonzero(self.food_active))
        phase_boost = 0.45 + self.day_phase * 0.9
        event_factor = 1.0
        if self.active_event:
            if self.active_event.kind == "drought":
                event_factor = 0.35
            elif self.active_event.kind == "virus":
                event_factor = 0.65
        target = int(self.food_capacity * np.clip(0.52 * self.food_bias * phase_boost * event_factor, 0.12, 0.98))
        missing = target - active_count
        if missing <= 0:
            return

        slots = np.where(~self.food_active)[0]
        if slots.size == 0:
            return
        amount = min(missing, slots.size, int(12 + self.rng.poisson(18)))
        chosen = slots[:amount]
        self.food_active[chosen] = True
        self.food_position[chosen, 0] = self.rng.random(amount) * self.width
        self.food_position[chosen, 1] = self.rng.random(amount) * self.height
        self.food_energy[chosen] = self.rng.uniform(6.0, 22.0, amount).astype(np.float32)

    def trigger_random_event(self, tick: int) -> dict:
        options = [
            ("meteor strike", "meteor", 170, 0.95),
            ("virus outbreak", "virus", 260, 0.62),
            ("drought", "drought", 360, 0.72),
            ("food collapse", "food_collapse", 220, 0.78),
            ("toxic contamination", "toxic", 300, 0.82),
            ("nutrient bloom", "bloom", 180, 0.7),
        ]
        name, kind, duration, intensity = options[int(self.rng.integers(0, len(options)))]
        event = ActiveEvent(
            name=name,
            kind=kind,
            ticks_remaining=duration,
            intensity=float(intensity),
            x=float(self.rng.random() * self.width),
            y=float(self.rng.random() * self.height),
        )
        self.active_event = event
        self.weather = name

        if kind == "food_collapse":
            active = np.where(self.food_active)[0]
            if active.size:
                lost = self.rng.choice(active, size=int(active.size * 0.45), replace=False)
                self.food_active[lost] = False
        elif kind == "bloom":
            self.food_bias = 1.85
        elif kind == "toxic":
            self.toxicity_bias += 0.25
        elif kind == "drought":
            self.temperature_bias += 0.18

        payload = {
            "tick": tick,
            "name": name,
            "kind": kind,
            "intensity": round(float(intensity), 3),
            "x": round(event.x, 3),
            "y": round(event.y, 3),
        }
        self.event_log = [payload, *self.event_log[:23]]
        return payload

    def apply_influence(self, influence: dict) -> None:
        action = influence.get("action")
        if action == "seed_food":
            self.food_bias = min(2.4, self.food_bias + 0.42)
            self._scatter_food(int(influence.get("amount", 160)))
        elif action == "cool":
            self.temperature_bias -= 0.06
        elif action == "heat":
            self.temperature_bias += 0.06
        elif action == "detox":
            self.toxicity_bias -= 0.08
        elif action == "toxic_pulse":
            self.toxicity_bias += 0.1
        elif action in {"meteor", "virus", "drought", "food_collapse", "toxic", "bloom"}:
            self._force_event(action)

    def _force_event(self, kind: str) -> None:
        mapping = {
            "meteor": "meteor strike",
            "virus": "virus outbreak",
            "drought": "drought",
            "food_collapse": "food collapse",
            "toxic": "toxic contamination",
            "bloom": "nutrient bloom",
        }
        self.active_event = ActiveEvent(
            name=mapping[kind],
            kind=kind,
            ticks_remaining=220,
            intensity=0.82,
            x=float(self.rng.random() * self.width),
            y=float(self.rng.random() * self.height),
        )
        self.weather = mapping[kind]

    def _scatter_food(self, amount: int) -> None:
        slots = np.where(~self.food_active)[0]
        if slots.size == 0:
            return
        chosen = slots[: min(amount, slots.size)]
        count = chosen.size
        self.food_active[chosen] = True
        self.food_position[chosen, 0] = self.rng.random(count) * self.width
        self.food_position[chosen, 1] = self.rng.random(count) * self.height
        self.food_energy[chosen] = self.rng.uniform(12.0, 28.0, count).astype(np.float32)

    def environment_at(self, positions: np.ndarray) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
        x = positions[:, 0] / self.width
        y = positions[:, 1] / self.height
        day = self.day_phase
        temperature = (
            0.48
            + 0.24 * np.sin((x * 5.4 + self.time * 0.006) * np.pi)
            + 0.16 * np.cos((y * 3.2 - self.time * 0.004) * np.pi)
            + self.temperature_bias
        )
        toxicity = (
            0.08
            + 0.08 * np.sin((x * 8.0 + y * 2.6 + self.time * 0.004) * np.pi)
            + self.toxicity_bias
        )
        light = np.clip(day + 0.18 * np.sin((x * 4.0 - y * 2.0) * np.pi), 0.0, 1.0)

        if self.active_event is not None:
            delta = positions - np.array([[self.active_event.x, self.active_event.y]], dtype=np.float32)
            delta[:, 0] = (delta[:, 0] + self.width / 2) % self.width - self.width / 2
            delta[:, 1] = (delta[:, 1] + self.height / 2) % self.height - self.height / 2
            distance = np.linalg.norm(delta, axis=1)
            local = np.exp(-(distance**2) / (2 * (self.width * 0.13) ** 2)) * self.active_event.intensity
            if self.active_event.kind == "meteor":
                temperature += local * 0.44
                toxicity += local * 0.18
            elif self.active_event.kind == "toxic":
                toxicity += local * 0.55
            elif self.active_event.kind == "drought":
                temperature += local * 0.32
            elif self.active_event.kind == "virus":
                toxicity += local * 0.28
                temperature += local * 0.12

        return (
            np.clip(temperature.astype(np.float32), 0.0, 1.0),
            np.clip(toxicity.astype(np.float32), 0.0, 1.0),
            np.clip(light.astype(np.float32), 0.0, 1.0),
        )

    def consume_food(self, food_index: int, amount: float) -> float:
        if food_index < 0 or not self.food_active[food_index]:
            return 0.0
        gained = min(float(self.food_energy[food_index]), amount)
        self.food_energy[food_index] -= gained
        if self.food_energy[food_index] <= 0.5:
            self.food_active[food_index] = False
        return gained

    def snapshot_food(self, limit: int = 900) -> list[dict]:
        active = np.where(self.food_active)[0]
        if active.size > limit:
            active = active[:limit]
        positions = self.food_position[active]
        energies = self.food_energy[active]
        return [
            {
                "x": round(float(positions[i, 0]), 3),
                "y": round(float(positions[i, 1]), 3),
                "energy": round(float(energies[i]), 3),
            }
            for i in range(active.size)
        ]

    def snapshot(self) -> dict:
        temp = 0.48 + self.temperature_bias
        tox = 0.08 + self.toxicity_bias
        event = None
        if self.active_event is not None:
            event = {
                "name": self.active_event.name,
                "kind": self.active_event.kind,
                "remaining": self.active_event.ticks_remaining,
                "intensity": round(self.active_event.intensity, 3),
                "x": round(self.active_event.x, 3),
                "y": round(self.active_event.y, 3),
            }
        return {
            "width": self.width,
            "height": self.height,
            "dayPhase": round(self.day_phase, 4),
            "temperature": round(float(np.clip(temp, 0.0, 1.0)), 4),
            "toxicity": round(float(np.clip(tox, 0.0, 1.0)), 4),
            "foodDensity": round(float(np.count_nonzero(self.food_active) / self.food_capacity), 4),
            "weather": self.weather,
            "event": event,
        }
