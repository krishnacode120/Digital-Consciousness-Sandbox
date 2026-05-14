import { Pause, Play, RotateCcw, SkipBack, Zap } from "lucide-react";
import styled from "styled-components";
import { postControl, postReset } from "../simulation/api";
import type { SimulationSnapshot } from "../simulation/types";
import { useSimulationStore } from "../store/simulationStore";
import { IconButton } from "../ui/IconButton";

export function TimelineController({ snapshot }: { snapshot: SimulationSnapshot | null }) {
  const history = useSimulationStore((state) => state.history);
  const historyIndex = useSimulationStore((state) => state.historyIndex);
  const setHistoryIndex = useSimulationStore((state) => state.setHistoryIndex);
  const clearHistory = useSimulationStore((state) => state.clearHistory);

  const paused = snapshot?.paused ?? false;
  const speed = snapshot?.speed ?? 1;
  const historyValue = historyIndex === null ? history.length : historyIndex;

  const togglePause = async () => {
    await postControl({ paused: !paused });
  };

  const changeSpeed = async (value: number) => {
    await postControl({ speed: value });
  };

  const reset = async () => {
    clearHistory();
    await postReset();
  };

  return (
    <Dock>
      <ControlCluster>
        <IconButton title={paused ? "Resume" : "Pause"} active={!paused} onClick={togglePause}>
          {paused ? <Play /> : <Pause />}
        </IconButton>
        <IconButton title="Live timeline" active={historyIndex === null} onClick={() => setHistoryIndex(null)}>
          <Zap />
        </IconButton>
        <IconButton title="Reset ecosystem" tone="red" onClick={reset}>
          <RotateCcw />
        </IconButton>
      </ControlCluster>
      <SliderGroup>
        <Label>
          <Zap />
          Speed
        </Label>
        <input
          aria-label="Simulation speed"
          type="range"
          min={0.25}
          max={8}
          step={0.25}
          value={speed}
          onChange={(event) => changeSpeed(Number(event.target.value))}
        />
        <Value>{speed.toFixed(2)}x</Value>
      </SliderGroup>
      <SliderGroup>
        <Label>
          <SkipBack />
          Timeline
        </Label>
        <input
          aria-label="Snapshot timeline"
          type="range"
          min={0}
          max={Math.max(1, history.length)}
          step={1}
          value={historyValue}
          onChange={(event) => {
            const value = Number(event.target.value);
            setHistoryIndex(value >= history.length ? null : value);
          }}
        />
        <Value>{historyIndex === null ? "live" : `-${history.length - historyIndex}`}</Value>
      </SliderGroup>
    </Dock>
  );
}

const Dock = styled.div`
  display: grid;
  grid-template-columns: auto minmax(180px, 1fr) minmax(180px, 1fr);
  align-items: center;
  gap: 14px;
  padding: 10px;
  border: 1px solid rgba(132, 246, 255, 0.22);
  border-radius: ${({ theme }) => theme.radius.panel};
  background: ${({ theme }) => theme.colors.panelStrong};
  box-shadow: ${({ theme }) => theme.shadow.panel};

  @media (max-width: 860px) {
    grid-template-columns: 1fr;
  }
`;

const ControlCluster = styled.div`
  display: flex;
  gap: 8px;
`;

const SliderGroup = styled.label`
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) 52px;
  align-items: center;
  gap: 10px;
  min-width: 0;

  input {
    width: 100%;
    accent-color: ${({ theme }) => theme.colors.cyan};
  }
`;

const Label = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: ${({ theme }) => theme.colors.muted};
  font-size: 11px;
  text-transform: uppercase;

  svg {
    width: 14px;
    height: 14px;
  }
`;

const Value = styled.span`
  color: ${({ theme }) => theme.colors.text};
  font-size: 12px;
  font-weight: 720;
  text-align: right;
`;
