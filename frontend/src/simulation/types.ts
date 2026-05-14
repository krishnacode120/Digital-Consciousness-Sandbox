export type ConnectionState = "connecting" | "live" | "offline";

export type TraitMap = {
  speed: number;
  vision_radius: number;
  aggression: number;
  curiosity: number;
  energy_efficiency: number;
  reproduction_threshold: number;
  communication_tendency: number;
  hue: number;
  movement_style: number;
  toxicity_resistance: number;
  sociality: number;
  neural_complexity: number;
};

export type MemoryPoint = { x: number; y: number } | null;

export type OrganismSnapshot = {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  energy: number;
  age: number;
  health: number;
  species: number;
  generation: number;
  parentId: number;
  mutationRate: number;
  communicationSignal: number;
  consciousness: number;
  action: string;
  color: string;
  traits: TraitMap;
  memory: {
    lastFoodLocation: MemoryPoint;
    dangerZone: MemoryPoint;
    reproductionSuccess: number;
  };
  brain: {
    decisionDiversity: number;
    dominantOutput: string;
    weightVariance: number;
  };
};

export type FoodSnapshot = {
  x: number;
  y: number;
  energy: number;
};

export type SignalSnapshot = {
  x: number;
  y: number;
  strength: number;
  frequency: number;
  hue: number;
  radius: number;
  species: number;
};

export type SpeciesSnapshot = {
  id: number;
  count: number;
  label: string;
  color: string;
  bornTick: number;
  peakPopulation: number;
  parentSpecies: number | null;
  generation: number;
  averageEnergy: number;
  consciousness: number;
  traits: TraitMap;
};

export type FossilSnapshot = {
  id: number;
  species: number;
  age: number;
  generation: number;
  color: string;
  dominantTrait: string;
  parentId: number;
  tick: number;
};

export type EcosystemEvent = {
  tick: number;
  name: string;
  kind: string;
  intensity: number;
  x: number;
  y: number;
};

export type WorldSnapshot = {
  width: number;
  height: number;
  dayPhase: number;
  temperature: number;
  toxicity: number;
  foodDensity: number;
  weather: string;
  event: null | {
    name: string;
    kind: string;
    remaining: number;
    intensity: number;
    x: number;
    y: number;
  };
};

export type SimulationSnapshot = {
  tick: number;
  seed: number;
  paused: boolean;
  speed: number;
  world: WorldSnapshot;
  stats: {
    organisms: number;
    speciesCount: number;
    averageIntelligence: number;
    extinctionEvents: number;
    mutationFrequency: number;
    generation: number;
    dominantSpecies: number | null;
    fossils: number;
    consciousness: number;
  };
  organisms: OrganismSnapshot[];
  food: FoodSnapshot[];
  signals: SignalSnapshot[];
  species: SpeciesSnapshot[];
  fossils: FossilSnapshot[];
  events: EcosystemEvent[];
};
