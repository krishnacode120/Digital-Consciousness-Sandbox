from __future__ import annotations

import math
import time
from collections import defaultdict
from typing import Any

import numpy as np

from backend.communication import SignalPool
from backend.ecosystem import World
from backend.genetics.dna import (
    DNA_TRAITS,
    TRAIT_INDEX,
    dna_to_color,
    mutate_dna,
    random_dna,
    species_key,
    trait_dict,
)
from backend.organisms import Organism
from backend.simulation.spatial import SpatialHash

INPUTS = 8
ACTIONS = 7
ACTION_NAMES = ["seek", "avoid", "eat", "reproduce", "communicate", "cluster", "wander"]


class SimulationEngine:
    def __init__(
        self,
        width: float = 180.0,
        height: float = 110.0,
        initial_organisms: int = 1000,
        max_organisms: int = 1400,
        seed: int | None = None,
    ) -> None:
        self.width = float(width)
        self.height = float(height)
        self.initial_organisms = int(initial_organisms)
        self.max_organisms = int(max_organisms)
        self.seed = seed if seed is not None else int(time.time() * 1000) % 2_147_483_647
        self.rng = np.random.default_rng(self.seed)
        self.world = World(width, height, food_capacity=3200, rng=self.rng)
        self.signals = SignalPool(4500, width, height)
        self.food_hash = SpatialHash(cell_size=10.0, width=width, height=height)
        self.organism_hash = SpatialHash(cell_size=14.0, width=width, height=height)
        self.paused = False
        self.speed = 1.0
        self.tick = 0
        self.next_id = 1
        self.species_registry: dict[tuple[int, int, int, int, int], int] = {}
        self.species_lineage: dict[int, dict[str, Any]] = {}
        self.extinction_events = 0
        self.mutation_frequency = 0.0
        self.recent_mutations: list[float] = []
        self.fossils: list[dict] = []
        self._allocate_arrays()
        self.reset(seed=self.seed)

    def _allocate_arrays(self) -> None:
        cap = self.max_organisms
        self.active = np.zeros(cap, dtype=bool)
        self.ids = np.zeros(cap, dtype=np.int64)
        self.position = np.zeros((cap, 2), dtype=np.float32)
        self.velocity = np.zeros((cap, 2), dtype=np.float32)
        self.energy = np.zeros(cap, dtype=np.float32)
        self.age = np.zeros(cap, dtype=np.float32)
        self.health = np.zeros(cap, dtype=np.float32)
        self.dna = np.zeros((cap, DNA_TRAITS), dtype=np.float32)
        self.brain = np.zeros((cap, INPUTS, ACTIONS), dtype=np.float32)
        self.memory_food = np.full((cap, 2), np.nan, dtype=np.float32)
        self.memory_danger = np.full((cap, 2), np.nan, dtype=np.float32)
        self.memory_reproduction_success = np.zeros(cap, dtype=np.float32)
        self.generation = np.zeros(cap, dtype=np.int32)
        self.parent_id = np.zeros(cap, dtype=np.int64)
        self.species = np.zeros(cap, dtype=np.int32)
        self.communication_signal = np.zeros(cap, dtype=np.float32)
        self.decision_diversity = np.zeros(cap, dtype=np.float32)
        self.last_action = np.zeros(cap, dtype=np.int32)
        self.mutation_rate = np.zeros(cap, dtype=np.float32)

    def reset(self, seed: int | None = None) -> None:
        if seed is not None:
            self.seed = seed
        self.rng = np.random.default_rng(self.seed)
        self.world = World(self.width, self.height, food_capacity=3200, rng=self.rng)
        self.signals = SignalPool(4500, self.width, self.height)
        self.active[:] = False
        self.tick = 0
        self.next_id = 1
        self.species_registry.clear()
        self.species_lineage.clear()
        self.extinction_events = 0
        self.mutation_frequency = 0.0
        self.recent_mutations.clear()
        self.fossils.clear()
        self._spawn_initial_population()

    def _spawn_initial_population(self) -> None:
        count = min(self.initial_organisms, self.max_organisms)
        slots = np.arange(count)
        self.active[slots] = True
        self.ids[slots] = np.arange(self.next_id, self.next_id + count)
        self.next_id += count
        self.position[slots, 0] = self.rng.random(count) * self.width
        self.position[slots, 1] = self.rng.random(count) * self.height
        angles = self.rng.random(count) * math.tau
        self.velocity[slots, 0] = np.cos(angles)
        self.velocity[slots, 1] = np.sin(angles)
        self.energy[slots] = self.rng.uniform(55.0, 115.0, count).astype(np.float32)
        self.age[slots] = self.rng.uniform(0.0, 40.0, count).astype(np.float32)
        self.health[slots] = 1.0
        self.dna[slots] = random_dna(self.rng, count)
        self.brain[slots] = self.rng.normal(0.0, 0.42, size=(count, INPUTS, ACTIONS)).astype(np.float32)
        self.generation[slots] = 1
        self.parent_id[slots] = 0
        self.memory_food[slots] = np.nan
        self.memory_danger[slots] = np.nan
        self.memory_reproduction_success[slots] = 0.0
        self.mutation_rate[slots] = self.rng.uniform(0.045, 0.11, count).astype(np.float32)
        self._classify_species(slots)

    def set_control(
        self,
        paused: bool | None = None,
        speed: float | None = None,
        influence: dict | None = None,
    ) -> None:
        if paused is not None:
            self.paused = bool(paused)
        if speed is not None:
            self.speed = float(np.clip(speed, 0.25, 8.0))
        if influence:
            self.world.apply_influence(influence)

    def step(self, dt: float = 1.0) -> None:
        if self.paused:
            return
        steps = max(1, int(round(self.speed)))
        fractional = self.speed / steps
        for _ in range(steps):
            self._single_step(dt * fractional)

    def _single_step(self, dt: float) -> None:
        self.tick += 1
        active_indices = np.where(self.active)[0]
        if active_indices.size == 0:
            self._spawn_initial_population()
            active_indices = np.where(self.active)[0]

        # Rebuild spatial hashes so queries return valid results
        food_active_indices = np.where(self.world.food_active)[0]
        self.food_hash.rebuild(self.world.food_position, food_active_indices)
        self.organism_hash.rebuild(self.position, active_indices)

        temperature, toxicity, light = self.world.environment_at(self.position[active_indices])

        metabolism = (
            0.045
            + self.dna[active_indices, TRAIT_INDEX["speed"]] * 0.017
            + (1.0 - self.dna[active_indices, TRAIT_INDEX["energy_efficiency"]]) * 0.028
            + toxicity * (0.09 - self.dna[active_indices, TRAIT_INDEX["toxicity_resistance"]] * 0.052)
            + np.abs(temperature - 0.52) * 0.035
        )
        self.energy[active_indices] -= metabolism.astype(np.float32) * dt
        self.age[active_indices] += dt
        self.health[active_indices] = np.clip(
            self.health[active_indices]
            + (self.energy[active_indices] / 140.0 - 0.34) * 0.008
            - toxicity * 0.006,
            0.0,
            1.0,
        )

        decision_stride = 1 if active_indices.size < 350 else 2 if active_indices.size < 750 else 4 if active_indices.size < 1400 else 5
        local_order = np.arange(active_indices.size)
        decision_mask = ((local_order + self.tick) % decision_stride) == 0
        decision_indices = active_indices[decision_mask]
        drift_indices = active_indices[~decision_mask]

        if drift_indices.size:
            drift_speed = self.dna[drift_indices, TRAIT_INDEX["speed"]]
            self.position[drift_indices] += self.velocity[drift_indices] * drift_speed[:, None] * (dt * 0.72)
            self.position[drift_indices, 0] %= self.width
            self.position[drift_indices, 1] %= self.height

        food_indices, food_vectors, food_distances = self._nearest_food_batch(decision_indices)
        neighbor_indices, neighbor_vectors, neighbor_distances = self._nearest_organism_batch(decision_indices)
        signal_vectors, signal_strengths = self._signal_influence_batch(decision_indices)
        decision_temperature = temperature[decision_mask]
        decision_toxicity = toxicity[decision_mask]
        decision_light = light[decision_mask]

        for local_pos, index in enumerate(decision_indices):
            self._update_organism(
                int(index),
                float(decision_temperature[local_pos]),
                float(decision_toxicity[local_pos]),
                float(decision_light[local_pos]),
                dt,
                int(food_indices[local_pos]),
                food_vectors[local_pos],
                float(food_distances[local_pos]),
                int(neighbor_indices[local_pos]),
                neighbor_vectors[local_pos],
                float(neighbor_distances[local_pos]),
                signal_vectors[local_pos],
                float(signal_strengths[local_pos]),
            )

        self.signals.step(dt)
        self.world.step(dt, self.tick)
        self._resolve_deaths()

        if self.tick % 24 == 0:
            self._classify_species(np.where(self.active)[0])
            self._detect_extinctions()

    def _update_organism(
        self,
        index: int,
        temperature: float,
        toxicity: float,
        light: float,
        dt: float,
        food_index: int,
        food_vector: np.ndarray,
        food_distance: float,
        neighbor_index: int,
        neighbor_vector: np.ndarray,
        neighbor_distance: float,
        signal_vector: np.ndarray,
        signal_strength: float,
    ) -> None:
        if not self.active[index]:
            return

        dna = self.dna[index]
        vision = float(dna[TRAIT_INDEX["vision_radius"]])
        speed = float(dna[TRAIT_INDEX["speed"]])
        energy_norm = float(np.clip(self.energy[index] / max(dna[TRAIT_INDEX["reproduction_threshold"]], 1.0), 0.0, 1.4))

        danger = toxicity
        if neighbor_index >= 0 and self.species[neighbor_index] != self.species[index]:
            danger += float(self.dna[neighbor_index, TRAIT_INDEX["aggression"]]) * max(0.0, 1.0 - neighbor_distance / max(vision, 1.0))

        inputs = np.array(
            [
                1.0 if food_index >= 0 else 0.0,
                1.0 - min(food_distance / max(vision, 1.0), 1.0),
                1.0 if neighbor_index >= 0 else 0.0,
                np.clip(danger, 0.0, 1.0),
                np.clip(energy_norm, 0.0, 1.0),
                signal_strength,
                temperature,
                light,
            ],
            dtype=np.float32,
        )

        outputs = inputs @ self.brain[index]
        outputs += np.array(
            [
                dna[TRAIT_INDEX["curiosity"]] * 0.35,
                danger * 0.85,
                inputs[1] * 0.75,
                energy_norm * 0.72 - 0.42,
                dna[TRAIT_INDEX["communication_tendency"]] * 0.55 + signal_strength * 0.18,
                dna[TRAIT_INDEX["sociality"]] * 0.62,
                dna[TRAIT_INDEX["curiosity"]] * 0.5,
            ],
            dtype=np.float32,
        )

        action = int(np.argmax(outputs))
        self.decision_diversity[index] = self.decision_diversity[index] * 0.985 + (0.015 if action != self.last_action[index] else 0.0)
        self.last_action[index] = action

        wander_angle = (self.tick * 0.017 + index * 0.113 + dna[TRAIT_INDEX["movement_style"]] * math.tau) % math.tau
        wander = np.array([math.cos(wander_angle), math.sin(wander_angle)], dtype=np.float32)
        direction = wander * (0.28 + dna[TRAIT_INDEX["curiosity"]] * 0.44)

        if food_index >= 0:
            direction += food_vector * (0.55 + outputs[0] * 0.08)
            self.memory_food[index] = self.position[index] + food_vector * min(food_distance, vision)
            self.memory_food[index, 0] %= self.width
            self.memory_food[index, 1] %= self.height
        elif not np.isnan(self.memory_food[index, 0]):
            memory_delta = self._wrapped_delta(self.memory_food[index], self.position[index])
            norm = np.linalg.norm(memory_delta)
            if norm > 1.0:
                direction += (memory_delta / norm) * 0.24

        if danger > 0.4:
            direction -= neighbor_vector * outputs[1] * 0.36
            self.memory_danger[index] = self.position[index]

        if signal_strength > 0:
            direction += signal_vector * (0.36 + dna[TRAIT_INDEX["sociality"]] * 0.42)

        if neighbor_index >= 0 and self.species[neighbor_index] == self.species[index]:
            direction += neighbor_vector * (dna[TRAIT_INDEX["sociality"]] - 0.45) * 0.34

        norm = np.linalg.norm(direction)
        if norm > 0:
            direction = direction / norm

        self.velocity[index] = self.velocity[index] * 0.78 + direction * 0.22
        vel_norm = np.linalg.norm(self.velocity[index])
        if vel_norm > 0:
            self.velocity[index] = self.velocity[index] / vel_norm
        self.position[index] += self.velocity[index] * speed * dt
        self.position[index, 0] %= self.width
        self.position[index, 1] %= self.height

        if food_index >= 0 and food_distance < 2.45 + speed * 0.4:
            gain = self.world.consume_food(food_index, 6.0 + dna[TRAIT_INDEX["energy_efficiency"]] * 6.5)
            self.energy[index] += gain * (0.72 + dna[TRAIT_INDEX["energy_efficiency"]] * 0.32)

        if neighbor_index >= 0 and neighbor_distance < 2.2 and outputs[1] < outputs[0]:
            self._attack(index, neighbor_index)

        if outputs[4] > 0.24 and self.energy[index] > 20.0 and self.rng.random() < dna[TRAIT_INDEX["communication_tendency"]] * 0.012:
            self._communicate(index, danger, energy_norm)

        threshold = float(dna[TRAIT_INDEX["reproduction_threshold"]])
        if self.energy[index] > threshold and outputs[3] > -0.1:
            probability = 0.004 + dna[TRAIT_INDEX["energy_efficiency"]] * 0.002 + self.memory_reproduction_success[index] * 0.001
            if self.rng.random() < probability:
                self._reproduce(index)

    def _nearest_food(self, index: int, vision: float) -> tuple[int, np.ndarray, float]:
        candidates = self.food_hash.query_radius(self.position[index], vision)
        if not candidates:
            return -1, np.zeros(2, dtype=np.float32), vision
        candidate_array = np.asarray(candidates, dtype=np.int32)
        active = candidate_array[self.world.food_active[candidate_array]]
        if active.size == 0:
            return -1, np.zeros(2, dtype=np.float32), vision
        delta = self.world.food_position[active] - self.position[index]
        delta[:, 0] = (delta[:, 0] + self.width / 2) % self.width - self.width / 2
        delta[:, 1] = (delta[:, 1] + self.height / 2) % self.height - self.height / 2
        distance = np.linalg.norm(delta, axis=1)
        within = np.where(distance < vision)[0]
        if within.size == 0:
            return -1, np.zeros(2, dtype=np.float32), vision
        best_local = within[int(np.argmin(distance[within]))]
        best = int(active[best_local])
        dist = float(distance[best_local])
        vector = delta[best_local] / max(dist, 1e-4)
        return best, vector.astype(np.float32), dist

    def _nearest_food_batch(self, active_indices: np.ndarray) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
        count = active_indices.size
        vision = self.dna[active_indices, TRAIT_INDEX["vision_radius"]]
        best_food = np.full(count, -1, dtype=np.int32)
        best_dist2 = np.full(count, np.inf, dtype=np.float32)
        best_delta = np.zeros((count, 2), dtype=np.float32)
        food_indices = np.where(self.world.food_active)[0]
        if count == 0 or food_indices.size == 0:
            return best_food, best_delta, vision.astype(np.float32)
        if food_indices.size > 640:
            food_indices = self.rng.choice(food_indices, size=640, replace=False)

        positions = self.position[active_indices]
        vision2 = vision * vision
        for start in range(0, food_indices.size, 512):
            chunk = food_indices[start : start + 512]
            delta = self.world.food_position[chunk][None, :, :] - positions[:, None, :]
            delta[:, :, 0] = (delta[:, :, 0] + self.width / 2) % self.width - self.width / 2
            delta[:, :, 1] = (delta[:, :, 1] + self.height / 2) % self.height - self.height / 2
            dist2 = np.sum(delta * delta, axis=2)
            dist2 = np.where(dist2 < vision2[:, None], dist2, np.inf)
            local = np.argmin(dist2, axis=1)
            local_dist = dist2[np.arange(count), local]
            update = local_dist < best_dist2
            if np.any(update):
                best_dist2[update] = local_dist[update]
                best_food[update] = chunk[local[update]]
                best_delta[update] = delta[np.arange(count)[update], local[update]]

        distances = np.sqrt(best_dist2).astype(np.float32)
        missing = ~np.isfinite(distances)
        distances[missing] = vision[missing]
        norms = np.maximum(distances[:, None], 1e-4)
        vectors = np.where(missing[:, None], 0.0, best_delta / norms)
        return best_food, vectors.astype(np.float32), distances.astype(np.float32)

    def _nearest_organism(self, index: int, vision: float) -> tuple[int, np.ndarray, float]:
        candidates = [candidate for candidate in self.organism_hash.query_radius(self.position[index], vision) if candidate != index and self.active[candidate]]
        if not candidates:
            return -1, np.zeros(2, dtype=np.float32), vision
        candidate_array = np.asarray(candidates, dtype=np.int32)
        delta = self.position[candidate_array] - self.position[index]
        delta[:, 0] = (delta[:, 0] + self.width / 2) % self.width - self.width / 2
        delta[:, 1] = (delta[:, 1] + self.height / 2) % self.height - self.height / 2
        distance = np.linalg.norm(delta, axis=1)
        within = np.where(distance < vision)[0]
        if within.size == 0:
            return -1, np.zeros(2, dtype=np.float32), vision
        nearest = within[int(np.argmin(distance[within]))]
        organism_index = int(candidate_array[nearest])
        dist = float(distance[nearest])
        vector = delta[nearest] / max(dist, 1e-4)
        return organism_index, vector.astype(np.float32), dist

    def _nearest_organism_batch(self, active_indices: np.ndarray) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
        count = active_indices.size
        vision = self.dna[active_indices, TRAIT_INDEX["vision_radius"]]
        best_neighbor = np.full(count, -1, dtype=np.int32)
        best_dist2 = np.full(count, np.inf, dtype=np.float32)
        best_delta = np.zeros((count, 2), dtype=np.float32)
        if count <= 1:
            return best_neighbor, best_delta, vision.astype(np.float32)

        positions = self.position[active_indices]
        vision2 = vision * vision
        candidate_indices = active_indices
        candidate_positions = positions
        if count > 560:
            sample = self.rng.choice(count, size=560, replace=False)
            candidate_indices = active_indices[sample]
            candidate_positions = self.position[candidate_indices]
        all_positions = candidate_positions[None, :, :]
        for start in range(0, count, 384):
            stop = min(start + 384, count)
            query = positions[start:stop]
            delta = all_positions - query[:, None, :]
            delta[:, :, 0] = (delta[:, :, 0] + self.width / 2) % self.width - self.width / 2
            delta[:, :, 1] = (delta[:, :, 1] + self.height / 2) % self.height - self.height / 2
            dist2 = np.sum(delta * delta, axis=2)
            rows = np.arange(stop - start)
            same = candidate_indices[None, :] == active_indices[start:stop, None]
            dist2[same] = np.inf
            dist2 = np.where(dist2 < vision2[start:stop, None], dist2, np.inf)
            local = np.argmin(dist2, axis=1)
            local_dist = dist2[rows, local]
            update_rows = np.where(local_dist < best_dist2[start:stop])[0]
            if update_rows.size:
                global_rows = start + update_rows
                best_dist2[global_rows] = local_dist[update_rows]
                best_neighbor[global_rows] = candidate_indices[local[update_rows]]
                best_delta[global_rows] = delta[update_rows, local[update_rows]]

        distances = np.sqrt(best_dist2).astype(np.float32)
        missing = ~np.isfinite(distances)
        distances[missing] = vision[missing]
        norms = np.maximum(distances[:, None], 1e-4)
        vectors = np.where(missing[:, None], 0.0, best_delta / norms)
        return best_neighbor, vectors.astype(np.float32), distances.astype(np.float32)

    def _signal_influence_batch(self, active_indices: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
        count = active_indices.size
        vectors = np.zeros((count, 2), dtype=np.float32)
        magnitudes = np.zeros(count, dtype=np.float32)
        signal_indices = np.where(self.signals.active)[0]
        if count == 0 or signal_indices.size == 0:
            return vectors, magnitudes

        if signal_indices.size > 480:
            strongest = np.argsort(self.signals.strength[signal_indices])[-480:]
            signal_indices = signal_indices[strongest]

        positions = self.position[active_indices]
        vision = self.dna[active_indices, TRAIT_INDEX["vision_radius"]]
        organism_species = self.species[active_indices]
        signal_positions = self.signals.position[signal_indices]
        signal_strength = self.signals.strength[signal_indices]
        signal_radius = self.signals.radius[signal_indices]
        signal_species = self.signals.species[signal_indices]

        for start in range(0, count, 384):
            stop = min(start + 384, count)
            delta = signal_positions[None, :, :] - positions[start:stop, None, :]
            delta[:, :, 0] = (delta[:, :, 0] + self.width / 2) % self.width - self.width / 2
            delta[:, :, 1] = (delta[:, :, 1] + self.height / 2) % self.height - self.height / 2
            distance = np.linalg.norm(delta, axis=2) + 1e-4
            radius = np.maximum(signal_radius[None, :], vision[start:stop, None] * 0.42)
            mask = distance < radius
            affinity = np.where(signal_species[None, :] == organism_species[start:stop, None], 1.0, -0.35)
            weights = np.where(mask, signal_strength[None, :] / distance * affinity, 0.0)
            summed = np.sum(delta * weights[:, :, None], axis=1)
            magnitude = np.clip(np.sum(np.abs(weights), axis=1), 0.0, 1.0)
            norm = np.linalg.norm(summed, axis=1)
            valid = norm > 0
            if np.any(valid):
                summed[valid] = summed[valid] / norm[valid, None]
            vectors[start:stop] = summed
            magnitudes[start:stop] = magnitude
        return vectors.astype(np.float32), magnitudes.astype(np.float32)

    def _wrapped_delta(self, target: np.ndarray, source: np.ndarray) -> np.ndarray:
        delta = target - source
        delta[0] = (delta[0] + self.width / 2) % self.width - self.width / 2
        delta[1] = (delta[1] + self.height / 2) % self.height - self.height / 2
        return delta

    def _attack(self, attacker: int, target: int) -> None:
        if not self.active[attacker] or not self.active[target]:
            return
        if self.species[attacker] == self.species[target]:
            return
        aggression = self.dna[attacker, TRAIT_INDEX["aggression"]]
        if aggression < 0.46:
            return
        damage = float(0.4 + aggression * 1.8)
        self.health[target] -= damage * 0.035
        self.energy[target] -= damage * 0.7
        self.energy[attacker] += damage * 0.32
        self.memory_danger[target] = self.position[attacker]

    def _communicate(self, index: int, danger: float, energy_norm: float) -> None:
        dna = self.dna[index]
        strength = float(np.clip(0.24 + danger * 0.44 + energy_norm * 0.18 + dna[TRAIT_INDEX["communication_tendency"]] * 0.28, 0.05, 1.0))
        frequency = float((dna[TRAIT_INDEX["movement_style"]] * 0.48 + danger * 0.34 + energy_norm * 0.18) % 1.0)
        radius = float(6.0 + dna[TRAIT_INDEX["vision_radius"]] * (0.28 + dna[TRAIT_INDEX["sociality"]] * 0.18))
        self.signals.emit(
            position=self.position[index].copy(),
            species=int(self.species[index]),
            strength=strength,
            frequency=frequency,
            hue=float(dna[TRAIT_INDEX["hue"]]),
            radius=radius,
        )
        self.energy[index] -= 0.18 + strength * 0.24
        self.communication_signal[index] = strength

    def _reproduce(self, parent: int) -> None:
        slots = np.where(~self.active)[0]
        if slots.size == 0:
            return
        child = int(slots[0])
        parent_energy = float(self.energy[parent])
        self.active[child] = True
        self.ids[child] = self.next_id
        self.next_id += 1
        offset_angle = self.rng.random() * math.tau
        self.position[child] = self.position[parent] + np.array([math.cos(offset_angle), math.sin(offset_angle)], dtype=np.float32) * 2.4
        self.position[child, 0] %= self.width
        self.position[child, 1] %= self.height
        self.velocity[child] = np.array([math.cos(offset_angle), math.sin(offset_angle)], dtype=np.float32)
        self.energy[child] = parent_energy * 0.42
        self.energy[parent] = parent_energy * 0.54
        self.age[child] = 0.0
        self.health[child] = min(1.0, self.health[parent] + 0.05)
        child_dna, mutation_distance = mutate_dna(self.dna[parent], self.rng, float(self.mutation_rate[parent]))
        self.dna[child] = child_dna
        self.brain[child] = self.brain[parent] + self.rng.normal(0.0, self.mutation_rate[parent] * 0.65, size=(INPUTS, ACTIONS)).astype(np.float32)
        if self.rng.random() < self.mutation_rate[parent] * 0.24:
            self.brain[child, int(self.rng.integers(0, INPUTS)), int(self.rng.integers(0, ACTIONS))] += self.rng.normal(0.0, 1.2)
        self.generation[child] = self.generation[parent] + 1
        self.parent_id[child] = self.ids[parent]
        self.memory_food[child] = self.memory_food[parent]
        self.memory_danger[child] = np.nan
        self.memory_reproduction_success[child] = 0.0
        self.memory_reproduction_success[parent] = min(5.0, self.memory_reproduction_success[parent] + 0.32)
        self.mutation_rate[child] = np.clip(self.mutation_rate[parent] + self.rng.normal(0.0, 0.006), 0.015, 0.18)
        self.recent_mutations.append(mutation_distance)
        self.recent_mutations = self.recent_mutations[-300:]
        self.mutation_frequency = float(np.mean(self.recent_mutations)) if self.recent_mutations else 0.0
        self._classify_species(np.array([child], dtype=np.int32))

    def _resolve_deaths(self) -> None:
        doomed = np.where(self.active & ((self.energy <= 0.0) | (self.health <= 0.0) | (self.age > 1850.0)))[0]
        if doomed.size == 0:
            return
        for index in doomed:
            self._record_fossil(int(index))
        self.active[doomed] = False

    def _record_fossil(self, index: int) -> None:
        fossil = {
            "id": int(self.ids[index]),
            "species": int(self.species[index]),
            "age": round(float(self.age[index]), 2),
            "generation": int(self.generation[index]),
            "color": dna_to_color(self.dna[index], float(self.health[index]), float(np.clip(self.energy[index] / 130.0, 0, 1))),
            "dominantTrait": self._dominant_trait(self.dna[index]),
            "parentId": int(self.parent_id[index]),
            "tick": self.tick,
        }
        self.fossils = [fossil, *self.fossils[:160]]

    def _classify_species(self, indices: np.ndarray) -> None:
        for index in indices:
            if not self.active[index]:
                continue
            band = int(np.clip(self.dna[index, TRAIT_INDEX["communication_tendency"]] * 1.8 + self.dna[index, TRAIT_INDEX["movement_style"]] * 1.2, 0, 2.99))
            key = species_key(self.dna[index], band)
            if key not in self.species_registry:
                species_id = len(self.species_registry) + 1
                self.species_registry[key] = species_id
                self.species_lineage[species_id] = {
                    "id": species_id,
                    "bornTick": self.tick,
                    "key": key,
                    "parentSpecies": int(self.species[index]) if self.species[index] > 0 else None,
                    "label": self._species_label(self.dna[index]),
                    "color": dna_to_color(self.dna[index]),
                    "peakPopulation": 0,
                    "lastCount": 0,
                    "extinct": False,
                }
            self.species[index] = self.species_registry[key]

    def _detect_extinctions(self) -> None:
        counts = defaultdict(int)
        for species_id in self.species[self.active]:
            counts[int(species_id)] += 1
        for species_id, info in self.species_lineage.items():
            count = counts.get(species_id, 0)
            info["peakPopulation"] = max(int(info.get("peakPopulation", 0)), count)
            if count == 0 and int(info.get("lastCount", 0)) > 0 and not info.get("extinct"):
                info["extinct"] = True
                info["extinctTick"] = self.tick
                self.extinction_events += 1
            if count > 0:
                info["extinct"] = False
            info["lastCount"] = count

    def _species_label(self, dna: np.ndarray) -> str:
        aggression = dna[TRAIT_INDEX["aggression"]]
        sociality = dna[TRAIT_INDEX["sociality"]]
        curiosity = dna[TRAIT_INDEX["curiosity"]]
        communication = dna[TRAIT_INDEX["communication_tendency"]]
        if aggression > 0.68:
            return "predator"
        if sociality > 0.68 and communication > 0.5:
            return "swarm"
        if curiosity > 0.72:
            return "explorer"
        if dna[TRAIT_INDEX["energy_efficiency"]] > 1.24:
            return "scavenger"
        return "gatherer"

    def _dominant_trait(self, dna: np.ndarray) -> str:
        names = ["speed", "vision_radius", "aggression", "curiosity", "energy_efficiency", "communication_tendency", "sociality", "neural_complexity"]
        normalized = []
        for name in names:
            trait = TRAIT_INDEX[name]
            low, high = dna_ranges_for(trait)
            normalized.append((name, float((dna[trait] - low) / max(high - low, 1e-4))))
        return max(normalized, key=lambda item: item[1])[0]

    def snapshot(self) -> dict:
        active_indices = np.where(self.active)[0]
        organisms = [self._organism_snapshot(int(index)) for index in active_indices]
        species = self._species_snapshot(active_indices)
        avg_intelligence = float(np.mean([organism["consciousness"] for organism in organisms])) if organisms else 0.0
        dominant = species[0]["id"] if species else None
        return {
            "tick": self.tick,
            "seed": self.seed,
            "paused": self.paused,
            "speed": self.speed,
            "world": self.world.snapshot(),
            "stats": {
                "organisms": int(active_indices.size),
                "speciesCount": len([item for item in species if item["count"] > 0]),
                "averageIntelligence": round(avg_intelligence, 4),
                "extinctionEvents": self.extinction_events,
                "mutationFrequency": round(self.mutation_frequency, 5),
                "generation": int(np.max(self.generation[active_indices])) if active_indices.size else 0,
                "dominantSpecies": dominant,
                "fossils": len(self.fossils),
                "consciousness": round(avg_intelligence * (1.0 + min(0.45, len(species) / 80)), 4),
            },
            "organisms": organisms,
            "food": self.world.snapshot_food(),
            "signals": self.signals.snapshot(),
            "species": species[:48],
            "fossils": self.fossils[:24],
            "events": self.world.event_log,
        }

    def _organism_snapshot(self, index: int) -> dict:
        dna = self.dna[index]
        energy_norm = float(np.clip(self.energy[index] / max(dna[TRAIT_INDEX["reproduction_threshold"]], 1.0), 0.0, 1.0))
        memory_complexity = float((not np.isnan(self.memory_food[index, 0])) + (not np.isnan(self.memory_danger[index, 0]))) / 2.0
        communication = float(dna[TRAIT_INDEX["communication_tendency"]] * 0.6 + self.communication_signal[index] * 0.4)
        adaptability = float(self.health[index] * 0.35 + energy_norm * 0.25 + self.memory_reproduction_success[index] * 0.08)
        social = float(dna[TRAIT_INDEX["sociality"]])
        decision = float(np.clip(self.decision_diversity[index] * 8.0, 0.0, 1.0))
        consciousness = np.clip(
            memory_complexity * 0.18
            + communication * 0.2
            + adaptability * 0.24
            + social * 0.16
            + decision * 0.1
            + dna[TRAIT_INDEX["neural_complexity"]] * 0.12,
            0.0,
            1.0,
        )
        return {
            "id": int(self.ids[index]),
            "x": round(float(self.position[index, 0]), 3),
            "y": round(float(self.position[index, 1]), 3),
            "vx": round(float(self.velocity[index, 0]), 4),
            "vy": round(float(self.velocity[index, 1]), 4),
            "energy": round(float(self.energy[index]), 3),
            "age": round(float(self.age[index]), 2),
            "health": round(float(self.health[index]), 4),
            "species": int(self.species[index]),
            "generation": int(self.generation[index]),
            "parentId": int(self.parent_id[index]),
            "mutationRate": round(float(self.mutation_rate[index]), 4),
            "communicationSignal": round(float(self.communication_signal[index]), 4),
            "consciousness": round(float(consciousness), 4),
            "action": ACTION_NAMES[int(self.last_action[index])],
            "color": dna_to_color(dna, float(self.health[index]), energy_norm),
            "traits": trait_dict(dna),
            "memory": {
                "lastFoodLocation": none_if_nan(self.memory_food[index]),
                "dangerZone": none_if_nan(self.memory_danger[index]),
                "reproductionSuccess": round(float(self.memory_reproduction_success[index]), 3),
            },
            "brain": {
                "decisionDiversity": round(float(self.decision_diversity[index]), 4),
                "dominantOutput": ACTION_NAMES[int(self.last_action[index])],
                "weightVariance": round(float(np.var(self.brain[index])), 4),
            },
        }

    def _species_snapshot(self, active_indices: np.ndarray) -> list[dict]:
        result = []
        if active_indices.size == 0:
            return result
        for species_id in sorted(set(int(value) for value in self.species[active_indices])):
            members = active_indices[self.species[active_indices] == species_id]
            if members.size == 0:
                continue
            info = self.species_lineage.get(species_id, {})
            mean_dna = np.mean(self.dna[members], axis=0)
            result.append(
                {
                    "id": species_id,
                    "count": int(members.size),
                    "label": info.get("label", self._species_label(mean_dna)),
                    "color": dna_to_color(mean_dna),
                    "bornTick": int(info.get("bornTick", 0)),
                    "peakPopulation": int(max(info.get("peakPopulation", 0), members.size)),
                    "parentSpecies": info.get("parentSpecies"),
                    "generation": int(np.max(self.generation[members])),
                    "averageEnergy": round(float(np.mean(self.energy[members])), 3),
                    "consciousness": round(float(np.mean([self._consciousness_for_index(int(idx)) for idx in members[:80]])), 4),
                    "traits": trait_dict(mean_dna),
                }
            )
        return sorted(result, key=lambda item: item["count"], reverse=True)

    def _consciousness_for_index(self, index: int) -> float:
        dna = self.dna[index]
        return float(
            np.clip(
                dna[TRAIT_INDEX["neural_complexity"]] * 0.28
                + dna[TRAIT_INDEX["communication_tendency"]] * 0.24
                + dna[TRAIT_INDEX["sociality"]] * 0.18
                + self.decision_diversity[index] * 1.8
                + self.memory_reproduction_success[index] * 0.04,
                0.0,
                1.0,
            )
        )

    def organism_detail(self, organism_id: int) -> Organism | None:
        matches = np.where(self.active & (self.ids == organism_id))[0]
        if matches.size == 0:
            return None
        index = int(matches[0])
        snap = self._organism_snapshot(index)
        return Organism(
            id=snap["id"],
            position=(snap["x"], snap["y"]),
            velocity=(snap["vx"], snap["vy"]),
            energy=snap["energy"],
            age=snap["age"],
            health=snap["health"],
            dna=snap["traits"],
            brain=snap["brain"],
            memory=snap["memory"],
            species=snap["species"],
            mutation_rate=snap["mutationRate"],
            communication_signal={"strength": snap["communicationSignal"]},
        )


def none_if_nan(value: np.ndarray) -> dict[str, float] | None:
    if np.isnan(value[0]) or np.isnan(value[1]):
        return None
    return {"x": round(float(value[0]), 3), "y": round(float(value[1]), 3)}


def dna_ranges_for(index: int) -> tuple[float, float]:
    from backend.genetics.dna import TRAIT_RANGES

    return float(TRAIT_RANGES[index, 0]), float(TRAIT_RANGES[index, 1])
