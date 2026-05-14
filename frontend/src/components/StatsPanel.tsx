import { Activity, Binary, BrainCircuit, Dna, Gauge, Skull, Sparkles } from "lucide-react";
import type { ReactNode } from "react";
import styled, { keyframes } from "styled-components";
import type { SimulationSnapshot } from "../simulation/types";
import { useSimulationStore } from "../store/simulationStore";
import { FinePrint, Panel, PanelBody, PanelHeader, PanelTitle } from "../ui/Panel";

export function StatsPanel({ snapshot }: { snapshot: SimulationSnapshot | null }) {
  const stats = snapshot?.stats;
  const world = snapshot?.world;
  const fps = useSimulationStore((state) => state.fps);

  return (
    <Panel initial={{ opacity: 0, x: -14 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.4 }}>
      <PanelHeader>
        <PanelTitle>Ecosystem Stats</PanelTitle>
        <HeaderRight>
          <FpsBadge $good={fps >= 10}>{fps} fps</FpsBadge>
          <FinePrint>{snapshot ? `T+${snapshot.tick}` : "No stream"}</FinePrint>
        </HeaderRight>
      </PanelHeader>
      <PanelBody>
        {/* Consciousness Gauge */}
        <ConsciousnessGauge value={stats?.consciousness ?? 0} />

        <MetricGrid>
          <Metric icon={<Activity />} label="Organisms" value={stats?.organisms ?? 0} color="cyan" />
          <Metric icon={<Dna />} label="Species" value={stats?.speciesCount ?? 0} color="magenta" />
          <Metric icon={<BrainCircuit />} label="Mind" value={formatPercent(stats?.averageIntelligence)} color="green" />
          <Metric icon={<Skull />} label="Extinctions" value={stats?.extinctionEvents ?? 0} color="red" />
          <Metric icon={<Binary />} label="Mutation" value={formatPercent(stats?.mutationFrequency, 2)} color="amber" />
          <Metric icon={<Sparkles />} label="Generation" value={stats?.generation ?? 0} color="purple" />
        </MetricGrid>
        <WorldReadout>
          <ReadoutRow>
            <span>Temperature</span>
            <Bar $value={world?.temperature ?? 0} $tone="#ffd166" />
            <strong>{formatPercent(world?.temperature)}</strong>
          </ReadoutRow>
          <ReadoutRow>
            <span>Food Density</span>
            <Bar $value={world?.foodDensity ?? 0} $tone="#52ffb8" />
            <strong>{formatPercent(world?.foodDensity)}</strong>
          </ReadoutRow>
          <ReadoutRow>
            <span>Toxicity</span>
            <Bar $value={world?.toxicity ?? 0} $tone="#ff4d6d" />
            <strong>{formatPercent(world?.toxicity)}</strong>
          </ReadoutRow>
          <ReadoutRow>
            <span>Light Cycle</span>
            <Bar $value={world?.dayPhase ?? 0} $tone="#33f6ff" />
            <strong>{formatPercent(world?.dayPhase)}</strong>
          </ReadoutRow>
        </WorldReadout>
      </PanelBody>
    </Panel>
  );
}

/* ---------- Consciousness Gauge ---------- */

function ConsciousnessGauge({ value }: { value: number }) {
  const percent = Math.round(Math.min(1, Math.max(0, value)) * 100);
  const circumference = 2 * Math.PI * 36;
  const offset = circumference - (percent / 100) * circumference;

  return (
    <GaugeWrap>
      <svg viewBox="0 0 80 80" width="80" height="80">
        <circle cx="40" cy="40" r="36" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="4" />
        <GaugeArc
          cx="40"
          cy="40"
          r="36"
          fill="none"
          stroke="url(#consciousnessGrad)"
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          transform="rotate(-90 40 40)"
        />
        <defs>
          <linearGradient id="consciousnessGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#33f6ff" />
            <stop offset="50%" stopColor="#52ffb8" />
            <stop offset="100%" stopColor="#ff4fd8" />
          </linearGradient>
        </defs>
      </svg>
      <GaugeCenter>
        <GaugeIcon><Gauge /></GaugeIcon>
        <GaugeValue>{percent}%</GaugeValue>
        <GaugeLabel>Consciousness</GaugeLabel>
      </GaugeCenter>
    </GaugeWrap>
  );
}

function Metric({
  icon,
  label,
  value,
  color,
}: {
  icon: ReactNode;
  label: string;
  value: string | number;
  color: "cyan" | "magenta" | "green" | "amber" | "red" | "purple";
}) {
  return (
    <MetricBox $color={color}>
      {icon}
      <span>{label}</span>
      <strong>{value}</strong>
    </MetricBox>
  );
}

function formatPercent(value?: number, digits = 0) {
  return `${(((value ?? 0) * 100)).toFixed(digits)}%`;
}

/* ---------- Styled Components ---------- */

const HeaderRight = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
`;

const FpsBadge = styled.span<{ $good: boolean }>`
  display: inline-block;
  padding: 2px 7px;
  border-radius: 999px;
  background: ${({ $good }) => $good ? "rgba(82, 255, 184, 0.12)" : "rgba(255, 77, 109, 0.15)"};
  color: ${({ $good, theme }) => $good ? theme.colors.green : theme.colors.red};
  font-size: 10px;
  font-weight: 700;
  font-family: "JetBrains Mono", monospace;
`;

const gaugeGlow = keyframes`
  0%, 100% { filter: drop-shadow(0 0 8px rgba(51, 246, 255, 0.3)); }
  50% { filter: drop-shadow(0 0 16px rgba(82, 255, 184, 0.5)); }
`;

const GaugeWrap = styled.div`
  position: relative;
  display: flex;
  justify-content: center;
  margin-bottom: 14px;
  animation: ${gaugeGlow} 4s ease-in-out infinite;
`;

const GaugeArc = styled.circle`
  transition: stroke-dashoffset 0.6s ease;
`;

const GaugeCenter = styled.div`
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
`;

const GaugeIcon = styled.div`
  svg {
    width: 14px;
    height: 14px;
    color: ${({ theme }) => theme.colors.cyan};
  }
`;

const GaugeValue = styled.div`
  font-size: 18px;
  font-weight: 780;
  line-height: 1;
  margin-top: 2px;
  background: linear-gradient(135deg, #33f6ff, #52ffb8);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
`;

const GaugeLabel = styled.div`
  font-size: 8px;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: ${({ theme }) => theme.colors.muted};
  margin-top: 2px;
`;

const MetricGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
`;

const MetricBox = styled.div<{ $color: "cyan" | "magenta" | "green" | "amber" | "red" | "purple" }>`
  min-height: 72px;
  padding: 10px;
  border: 1px solid ${({ theme, $color }) => `color-mix(in srgb, ${theme.colors[$color]} 32%, transparent)`};
  border-radius: ${({ theme }) => theme.radius.small};
  background: rgba(255, 255, 255, 0.035);

  svg {
    width: 17px;
    height: 17px;
    color: ${({ theme, $color }) => theme.colors[$color]};
    filter: drop-shadow(0 0 8px ${({ theme, $color }) => theme.colors[$color]});
  }

  span,
  strong {
    display: block;
  }

  span {
    margin-top: 8px;
    color: ${({ theme }) => theme.colors.muted};
    font-size: 11px;
  }

  strong {
    margin-top: 2px;
    font-size: 20px;
    line-height: 1;
  }
`;

const WorldReadout = styled.div`
  display: grid;
  gap: 10px;
  margin-top: 16px;
`;

const ReadoutRow = styled.div`
  display: grid;
  grid-template-columns: 88px minmax(0, 1fr) 46px;
  align-items: center;
  gap: 8px;
  color: ${({ theme }) => theme.colors.muted};
  font-size: 11px;

  strong {
    color: ${({ theme }) => theme.colors.text};
    font-weight: 650;
    text-align: right;
  }
`;

const Bar = styled.div<{ $value: number; $tone: string }>`
  height: 6px;
  border-radius: 999px;
  background:
    linear-gradient(90deg, ${({ $tone, $value }) => `${$tone} ${Math.max(0, Math.min(100, $value * 100))}%`}, transparent 0),
    rgba(255, 255, 255, 0.08);
  box-shadow: 0 0 10px ${({ $tone }) => $tone}55;
`;
