# 🧬 Digital Consciousness Sandbox

A futuristic **artificial-life laboratory** featuring a FastAPI/NumPy simulation backend and a React + Three.js real-time 3D visualization frontend. Watch digital organisms evolve, communicate, speciate, and develop emergent consciousness in a dynamic ecosystem.

---

## ✨ Features

### Simulation Engine
- **1000+ digital organisms** with neural-network brains, genetic DNA, and memory systems
- **12 DNA traits** including speed, vision, aggression, sociality, and neural complexity
- **Species evolution** — organisms speciate through mutation and natural selection
- **Consciousness metric** — emergent consciousness measured from memory, communication, decision diversity, and social behavior
- **Communication signals** — organisms emit and respond to species-specific signals
- **Dynamic world events** — meteor strikes, virus outbreaks, droughts, toxic contamination, nutrient blooms
- **Fossil record** — extinct organisms are preserved for analysis

### Frontend Visualization
- **Real-time 3D canvas** powered by Three.js with custom GLSL shaders for particles, trails, and signals
- **Population timeline chart** — live-updating canvas chart tracking organisms, species, and consciousness
- **Organism inspector** — click any organism to see its DNA, brain, memory, lineage, and traits
- **Camera follow mode** — lock the camera onto a selected organism
- **Zoom & pan controls** — mouse wheel to zoom, shift+drag to pan
- **Species evolution tree** — visual branch display of living species
- **Environment controls** — seed food, trigger events, adjust temperature and toxicity
- **Keyboard shortcuts** — Space (pause), R (reset), 1-8 (speed), F (follow), Esc (deselect)
- **Consciousness gauge** — animated SVG gauge showing ecosystem-wide consciousness level
- **FPS monitor** — real-time performance indicator

### Architecture
```
backend/
├── main.py                  # FastAPI app, REST + WebSocket endpoints
├── simulation/
│   ├── engine.py            # Core simulation loop (NumPy-vectorized)
│   └── spatial.py           # Spatial hash for neighbor queries
├── organisms/
│   └── organism.py          # Organism data model
├── ecosystem/
│   └── world.py             # World state, food, events, climate
├── genetics/
│   └── dna.py               # DNA traits, mutation, speciation
├── communication/
│   └── signals.py           # Signal pool for organism communication
└── tests/
    └── test_simulation.py   # 10 unit tests

frontend/
├── src/
│   ├── pages/LabPage.tsx           # Main layout + keyboard shortcuts
│   ├── components/
│   │   ├── SimulationCanvas.tsx     # Three.js 3D visualization
│   │   ├── StatsPanel.tsx           # Ecosystem metrics + consciousness gauge
│   │   ├── PopulationChart.tsx      # Canvas-based timeline chart
│   │   ├── InspectorPanel.tsx       # Organism detail inspector
│   │   ├── SpeciesEvolutionPanel.tsx # Species tree view
│   │   ├── EnvironmentControls.tsx  # World influence buttons
│   │   ├── EventLog.tsx             # Fossil & event feed
│   │   └── TimelineController.tsx   # Playback controls
│   ├── hooks/useSimulationSocket.ts # WebSocket connection
│   ├── store/simulationStore.ts     # Zustand state management
│   ├── simulation/                  # API client + TypeScript types
│   ├── styles/                      # Theme, global styles
│   └── ui/                          # Reusable UI primitives
└── index.html
```

---

## 🚀 Quick Start

### Prerequisites
- **Python 3.11+** with pip
- **Node.js 18+** with npm

### Backend
```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r backend/requirements.txt
python -m uvicorn backend.main:app --reload --port 8000
```

### Frontend (separate terminal)
```powershell
cd frontend
npm install
npm run dev
```

Open **http://localhost:5173** in your browser.

---

## 🧪 Testing

```powershell
# Backend tests
pip install -r backend/requirements-dev.txt
python -m pytest backend/tests -v

# Frontend type-check & build
cd frontend
npm run build
```

---

## 🎮 Controls

| Key | Action |
|-----|--------|
| `Space` | Pause / Resume |
| `R` | Reset ecosystem |
| `1`–`8` | Set simulation speed |
| `F` | Toggle follow mode on selected organism |
| `Esc` | Deselect organism |
| `Scroll` | Zoom in/out |
| `Shift + Drag` | Pan camera |
| `Click organism` | Select & inspect |

---

## 🛠 Tech Stack

| Layer | Technology |
|-------|------------|
| Backend | Python, FastAPI, NumPy, Pydantic |
| Frontend | React 19, TypeScript, Three.js (R3F) |
| State | Zustand |
| Styling | styled-components, Framer Motion |
| Build | Vite |

---

## 📄 License

MIT License — feel free to use, modify, and distribute.
