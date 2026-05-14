import { useEffect } from "react";
import { Cpu, DatabaseZap, FlaskConical, Keyboard, RadioTower } from "lucide-react";
import styled from "styled-components";
import { EnvironmentControls } from "../components/EnvironmentControls";
import { EventLog } from "../components/EventLog";
import { InspectorPanel } from "../components/InspectorPanel";
import { PopulationChart } from "../components/PopulationChart";
import { SimulationCanvas } from "../components/SimulationCanvas";
import { SpeciesEvolutionPanel } from "../components/SpeciesEvolutionPanel";
import { StatsPanel } from "../components/StatsPanel";
import { TimelineController } from "../components/TimelineController";
import { postControl, postReset } from "../simulation/api";
import { useSimulationSocket } from "../hooks/useSimulationSocket";
import { selectDisplayedSnapshot, selectedOrganism, useSimulationStore } from "../store/simulationStore";

export function LabPage() {
  useSimulationSocket();

  const snapshot = useSimulationStore(selectDisplayedSnapshot);
  const liveSnapshot = useSimulationStore((state) => state.snapshot);
  const selectedId = useSimulationStore((state) => state.selectedId);
  const connection = useSimulationStore((state) => state.connection);
  const organism = selectedOrganism(snapshot, selectedId);

  // Keyboard shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      // Ignore when typing in inputs
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      switch (e.key) {
        case " ":
          e.preventDefault();
          postControl({ paused: !(liveSnapshot?.paused ?? false) });
          break;
        case "r":
        case "R":
          if (!e.ctrlKey && !e.metaKey) {
            useSimulationStore.getState().clearHistory();
            postReset();
          }
          break;
        case "1": postControl({ speed: 0.25 }); break;
        case "2": postControl({ speed: 0.5 }); break;
        case "3": postControl({ speed: 1 }); break;
        case "4": postControl({ speed: 2 }); break;
        case "5": postControl({ speed: 3 }); break;
        case "6": postControl({ speed: 4 }); break;
        case "7": postControl({ speed: 6 }); break;
        case "8": postControl({ speed: 8 }); break;
        case "Escape":
          useSimulationStore.getState().selectOrganism(null);
          useSimulationStore.getState().setFollowSelected(false);
          break;
        case "f":
        case "F": {
          const store = useSimulationStore.getState();
          if (store.selectedId !== null) {
            store.setFollowSelected(!store.followSelected);
          }
          break;
        }
      }
    };

    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [liveSnapshot?.paused]);

  return (
    <Shell>
      <TopBar>
        <Brand>
          <FlaskConical />
          <div>
            <strong>Digital Consciousness Sandbox</strong>
            <span>Artificial Life Laboratory</span>
          </div>
        </Brand>
        <StatusStrip>
          <StatusPill $state={connection}>
            <RadioTower />
            {connection}
          </StatusPill>
          <StatusPill $state="live">
            <Cpu />
            {liveSnapshot ? `${liveSnapshot.organisms.length} agents` : "boot"}
          </StatusPill>
          <StatusPill $state="connecting">
            <DatabaseZap />
            seed {liveSnapshot?.seed ?? "sync"}
          </StatusPill>
          <ShortcutHint title="Space=Pause  R=Reset  1-8=Speed  F=Follow  Esc=Deselect">
            <Keyboard />
          </ShortcutHint>
        </StatusStrip>
      </TopBar>

      <Workspace>
        <LeftRail>
          <StatsPanel snapshot={snapshot} />
          <PopulationChart />
          <SpeciesEvolutionPanel species={snapshot?.species ?? []} />
        </LeftRail>

        <MainStage>
          <SimulationCanvas snapshot={snapshot} selectedId={selectedId} />
          <TimelineController snapshot={liveSnapshot} />
        </MainStage>

        <RightRail>
          <InspectorPanel organism={organism} />
          <EnvironmentControls world={snapshot?.world ?? null} />
          <EventLog events={snapshot?.events ?? []} fossils={snapshot?.fossils ?? []} />
        </RightRail>
      </Workspace>
    </Shell>
  );
}

const Shell = styled.main`
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  width: 100vw;
  height: 100vh;
  min-width: 320px;
  padding: 14px;
  gap: 12px;
  background:
    repeating-linear-gradient(90deg, rgba(132, 246, 255, 0.035) 0 1px, transparent 1px 74px),
    repeating-linear-gradient(0deg, rgba(255, 79, 216, 0.025) 0 1px, transparent 1px 68px),
    linear-gradient(160deg, #020208 0%, #050611 48%, #020208 100%);

  @media (max-width: 920px) {
    height: auto;
    min-height: 100vh;
    overflow: auto;
  }
`;

const TopBar = styled.header`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  min-height: 58px;
  padding: 10px 12px;
  border: 1px solid rgba(132, 246, 255, 0.22);
  border-radius: ${({ theme }) => theme.radius.panel};
  background: ${({ theme }) => theme.colors.panelStrong};
  box-shadow: ${({ theme }) => theme.shadow.panel};

  @media (max-width: 760px) {
    align-items: flex-start;
    flex-direction: column;
  }
`;

const Brand = styled.div`
  display: flex;
  align-items: center;
  min-width: 0;
  gap: 10px;

  svg {
    width: 30px;
    height: 30px;
    color: ${({ theme }) => theme.colors.cyan};
    filter: drop-shadow(0 0 14px rgba(51, 246, 255, 0.6));
  }

  strong,
  span {
    display: block;
  }

  strong {
    overflow-wrap: anywhere;
    font-size: clamp(18px, 2.1vw, 27px);
    line-height: 1.05;
    text-transform: uppercase;
  }

  span {
    margin-top: 4px;
    color: ${({ theme }) => theme.colors.muted};
    font-size: 11px;
    letter-spacing: 0.1em;
    text-transform: uppercase;
  }
`;

const StatusStrip = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
`;

const StatusPill = styled.div<{ $state: string }>`
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-height: 32px;
  padding: 7px 10px;
  color: ${({ theme, $state }) =>
    $state === "offline" ? theme.colors.red : $state === "connecting" ? theme.colors.amber : theme.colors.green};
  border: 1px solid currentColor;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.035);
  font-size: 11px;
  font-weight: 760;
  text-transform: uppercase;
  box-shadow: 0 0 14px color-mix(in srgb, currentColor 24%, transparent);

  svg {
    width: 14px;
    height: 14px;
  }
`;

const ShortcutHint = styled.div`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border: 1px solid rgba(132, 246, 255, 0.18);
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.03);
  cursor: help;

  svg {
    width: 14px;
    height: 14px;
    color: ${({ theme }) => theme.colors.muted};
  }

  &:hover svg {
    color: ${({ theme }) => theme.colors.cyan};
  }
`;

const Workspace = styled.div`
  display: grid;
  grid-template-columns: minmax(250px, 310px) minmax(360px, 1fr) minmax(280px, 360px);
  min-height: 0;
  gap: 12px;

  @media (max-width: 1180px) {
    grid-template-columns: minmax(260px, 320px) minmax(420px, 1fr);
    grid-template-areas:
      "left main"
      "right right";
    overflow: auto;
  }

  @media (max-width: 920px) {
    grid-template-columns: 1fr;
    grid-template-areas:
      "main"
      "left"
      "right";
  }
`;

const LeftRail = styled.aside`
  display: grid;
  grid-template-rows: auto auto minmax(0, 1fr);
  min-height: 0;
  gap: 12px;
  overflow: auto;

  @media (max-width: 1180px) {
    grid-area: left;
  }
`;

const RightRail = styled.aside`
  display: grid;
  grid-template-rows: auto auto minmax(0, 1fr);
  min-height: 0;
  gap: 12px;
  overflow: auto;

  @media (max-width: 1180px) {
    grid-area: right;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    grid-template-rows: auto;
  }

  @media (max-width: 920px) {
    grid-template-columns: 1fr;
  }
`;

const MainStage = styled.section`
  display: grid;
  grid-template-rows: minmax(0, 1fr) auto;
  min-width: 0;
  min-height: 0;
  gap: 12px;

  @media (max-width: 1180px) {
    grid-area: main;
  }

  @media (max-width: 920px) {
    min-height: 560px;
  }
`;
