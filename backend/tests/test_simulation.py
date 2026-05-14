import numpy as np

from backend.simulation import SimulationEngine


def test_engine_starts_with_viable_population() -> None:
    engine = SimulationEngine(initial_organisms=200, max_organisms=360, seed=7)
    snapshot = engine.snapshot()

    assert snapshot["stats"]["organisms"] == 200
    assert snapshot["stats"]["speciesCount"] > 0
    assert snapshot["world"]["width"] == 180.0


def test_engine_steps_and_preserves_bounds() -> None:
    engine = SimulationEngine(initial_organisms=200, max_organisms=360, seed=11)
    for _ in range(12):
        engine.step()
    snapshot = engine.snapshot()

    assert snapshot["tick"] == 12
    assert snapshot["stats"]["organisms"] > 0
    for organism in snapshot["organisms"][:20]:
        assert 0 <= organism["x"] <= snapshot["world"]["width"]
        assert 0 <= organism["y"] <= snapshot["world"]["height"]


def test_death_resolution_removes_depleted_organisms() -> None:
    engine = SimulationEngine(initial_organisms=50, max_organisms=100, seed=42)
    # Force energy depletion on several organisms
    active = np.where(engine.active)[0][:10]
    engine.energy[active] = -5.0
    engine._resolve_deaths()
    assert not np.any(engine.active[active])


def test_reproduction_creates_child() -> None:
    engine = SimulationEngine(initial_organisms=50, max_organisms=100, seed=99)
    # Find a slot and give it enough energy to reproduce
    parent = int(np.where(engine.active)[0][0])
    engine.energy[parent] = 250.0
    initial_count = int(engine.active.sum())
    engine._reproduce(parent)
    new_count = int(engine.active.sum())
    assert new_count == initial_count + 1


def test_species_classification_assigns_species_ids() -> None:
    engine = SimulationEngine(initial_organisms=100, max_organisms=200, seed=13)
    active = np.where(engine.active)[0]
    species_values = engine.species[active]
    assert np.all(species_values > 0), "All active organisms should have a species"
    unique = np.unique(species_values)
    assert len(unique) >= 2, "Should have at least 2 species from 100 organisms"


def test_reset_clears_state() -> None:
    engine = SimulationEngine(initial_organisms=100, max_organisms=200, seed=5)
    for _ in range(30):
        engine.step()
    assert engine.tick == 30
    engine.reset(seed=5)
    assert engine.tick == 0
    assert int(engine.active.sum()) == 100


def test_snapshot_contains_required_keys() -> None:
    engine = SimulationEngine(initial_organisms=50, max_organisms=100, seed=21)
    snapshot = engine.snapshot()
    required = {"tick", "seed", "paused", "speed", "world", "stats", "organisms", "food", "signals", "species", "fossils", "events"}
    assert required.issubset(set(snapshot.keys()))
    stat_keys = {"organisms", "speciesCount", "averageIntelligence", "extinctionEvents", "mutationFrequency", "generation", "dominantSpecies", "fossils", "consciousness"}
    assert stat_keys.issubset(set(snapshot["stats"].keys()))


def test_organism_detail_returns_none_for_missing_id() -> None:
    engine = SimulationEngine(initial_organisms=50, max_organisms=100, seed=77)
    result = engine.organism_detail(999999)
    assert result is None


def test_set_control_pauses_and_changes_speed() -> None:
    engine = SimulationEngine(initial_organisms=50, max_organisms=100, seed=33)
    engine.set_control(paused=True, speed=4.0)
    assert engine.paused is True
    assert engine.speed == 4.0
    # Speed should be clamped
    engine.set_control(speed=99.0)
    assert engine.speed == 8.0


def test_fossil_recorded_on_death() -> None:
    engine = SimulationEngine(initial_organisms=50, max_organisms=100, seed=55)
    target = int(np.where(engine.active)[0][0])
    engine.energy[target] = -10.0
    engine._resolve_deaths()
    assert len(engine.fossils) > 0
    assert engine.fossils[0]["id"] == int(engine.ids[target])
