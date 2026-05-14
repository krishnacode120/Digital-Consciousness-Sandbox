import { create } from "zustand";
import type { ConnectionState, OrganismSnapshot, SimulationSnapshot } from "../simulation/types";

type PopulationPoint = {
  tick: number;
  organisms: number;
  species: number;
  consciousness: number;
};

type SimulationStore = {
  connection: ConnectionState;
  snapshot: SimulationSnapshot | null;
  history: SimulationSnapshot[];
  historyIndex: number | null;
  selectedId: number | null;
  followSelected: boolean;
  fps: number;
  populationHistory: PopulationPoint[];
  setConnection: (connection: ConnectionState) => void;
  ingestSnapshot: (snapshot: SimulationSnapshot) => void;
  selectOrganism: (id: number | null) => void;
  setHistoryIndex: (index: number | null) => void;
  clearHistory: () => void;
  setFollowSelected: (follow: boolean) => void;
};

const HISTORY_LIMIT = 240;
const POPULATION_HISTORY_LIMIT = 400;

let _lastFrameTime = performance.now();
let _frameCount = 0;
let _currentFps = 0;

function measureFps(): number {
  _frameCount++;
  const now = performance.now();
  const elapsed = now - _lastFrameTime;
  if (elapsed >= 1000) {
    _currentFps = Math.round((_frameCount * 1000) / elapsed);
    _frameCount = 0;
    _lastFrameTime = now;
  }
  return _currentFps;
}

export const useSimulationStore = create<SimulationStore>((set) => ({
  connection: "connecting",
  snapshot: null,
  history: [],
  historyIndex: null,
  selectedId: null,
  followSelected: false,
  fps: 0,
  populationHistory: [],
  setConnection: (connection) => set({ connection }),
  ingestSnapshot: (snapshot) =>
    set((state) => {
      const fps = measureFps();
      const history = state.historyIndex === null ? [...state.history, snapshot].slice(-HISTORY_LIMIT) : state.history;
      const selectedStillExists = state.selectedId === null || snapshot.organisms.some((organism) => organism.id === state.selectedId);

      const point: PopulationPoint = {
        tick: snapshot.tick,
        organisms: snapshot.stats.organisms,
        species: snapshot.stats.speciesCount,
        consciousness: snapshot.stats.consciousness,
      };
      const populationHistory = [...state.populationHistory, point].slice(-POPULATION_HISTORY_LIMIT);

      return {
        snapshot,
        history,
        fps,
        populationHistory,
        selectedId: selectedStillExists ? state.selectedId : null,
      };
    }),
  selectOrganism: (id) => set({ selectedId: id }),
  setHistoryIndex: (index) => set({ historyIndex: index }),
  clearHistory: () => set({ history: [], historyIndex: null, populationHistory: [] }),
  setFollowSelected: (follow) => set({ followSelected: follow }),
}));

export function selectDisplayedSnapshot(state: SimulationStore): SimulationSnapshot | null {
  if (state.historyIndex !== null) {
    return state.history[state.historyIndex] ?? state.snapshot;
  }
  return state.snapshot;
}

export function selectedOrganism(snapshot: SimulationSnapshot | null, selectedId: number | null): OrganismSnapshot | null {
  if (!snapshot || selectedId === null) {
    return null;
  }
  return snapshot.organisms.find((organism) => organism.id === selectedId) ?? null;
}
