import { BrainCircuit, CircleDot, Crosshair, Dna, Fingerprint, RadioTower } from "lucide-react";
import styled from "styled-components";
import type { OrganismSnapshot } from "../simulation/types";
import { useSimulationStore } from "../store/simulationStore";
import { FinePrint, Panel, PanelBody, PanelHeader, PanelTitle } from "../ui/Panel";

const TRAITS: Array<[keyof OrganismSnapshot["traits"], string, number]> = [
  ["speed", "Speed", 2.75],
  ["vision_radius", "Vision", 30],
  ["aggression", "Aggression", 1],
  ["curiosity", "Curiosity", 1],
  ["energy_efficiency", "Efficiency", 1.65],
  ["communication_tendency", "Signal", 1],
  ["sociality", "Sociality", 1],
  ["neural_complexity", "Neural", 1],
];

export function InspectorPanel({ organism }: { organism: OrganismSnapshot | null }) {
  const followSelected = useSimulationStore((state) => state.followSelected);
  const setFollowSelected = useSimulationStore((state) => state.setFollowSelected);

  return (
    <Panel initial={{ opacity: 0, x: 14 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.4 }}>
      <PanelHeader>
        <PanelTitle>Organism Inspector</PanelTitle>
        <FinePrint>{organism ? `ID ${organism.id}` : "No active selection"}</FinePrint>
      </PanelHeader>
      <PanelBody>
        {organism ? (
          <InspectorStack>
            <Identity $color={organism.color}>
              <ColorChip />
              <div>
                <strong>S-{organism.species.toString().padStart(3, "0")}</strong>
                <span>{organism.action} / G{organism.generation}</span>
              </div>
              <Consciousness>{(organism.consciousness * 100).toFixed(0)}%</Consciousness>
            </Identity>
            <FollowRow>
              <FollowButton
                type="button"
                $active={followSelected}
                onClick={() => setFollowSelected(!followSelected)}
                title={followSelected ? "Stop following" : "Follow organism"}
              >
                <Crosshair />
                {followSelected ? "Following" : "Follow"}
              </FollowButton>
              <LineageBadge>
                <span>Lineage</span>
                <strong>G{organism.generation} · {organism.parentId ? `from #${organism.parentId}` : "Root"}</strong>
              </LineageBadge>
            </FollowRow>
            <TraitList>
              {TRAITS.map(([key, label, max]) => (
                <TraitRow key={key}>
                  <span>{label}</span>
                  <TraitBar $value={Math.min(1, organism.traits[key] / max)} $color={organism.color} />
                  <strong>{organism.traits[key].toFixed(key === "vision_radius" ? 1 : 2)}</strong>
                </TraitRow>
              ))}
            </TraitList>
            <SignalGrid>
              <InfoCell>
                <Dna />
                <span>Mutation</span>
                <strong>{(organism.mutationRate * 100).toFixed(1)}%</strong>
              </InfoCell>
              <InfoCell>
                <BrainCircuit />
                <span>Variance</span>
                <strong>{organism.brain.weightVariance.toFixed(2)}</strong>
              </InfoCell>
              <InfoCell>
                <RadioTower />
                <span>Pulse</span>
                <strong>{(organism.communicationSignal * 100).toFixed(0)}%</strong>
              </InfoCell>
              <InfoCell>
                <Fingerprint />
                <span>Parent</span>
                <strong>{organism.parentId || "root"}</strong>
              </InfoCell>
            </SignalGrid>
            <MemoryBlock>
              <MemoryTitle>
                <CircleDot />
                Memory
              </MemoryTitle>
              <MemoryLine>
                <span>Food</span>
                <strong>{formatPoint(organism.memory.lastFoodLocation)}</strong>
              </MemoryLine>
              <MemoryLine>
                <span>Danger</span>
                <strong>{formatPoint(organism.memory.dangerZone)}</strong>
              </MemoryLine>
              <MemoryLine>
                <span>Reproduction</span>
                <strong>{organism.memory.reproductionSuccess.toFixed(2)}</strong>
              </MemoryLine>
            </MemoryBlock>
          </InspectorStack>
        ) : (
          <EmptySelection>
            <BrainCircuit />
            <span>Selection buffer empty</span>
          </EmptySelection>
        )}
      </PanelBody>
    </Panel>
  );
}

function formatPoint(point: { x: number; y: number } | null) {
  return point ? `${point.x.toFixed(1)}, ${point.y.toFixed(1)}` : "none";
}

const InspectorStack = styled.div`
  display: grid;
  gap: 14px;
`;

const Identity = styled.div<{ $color: string }>`
  display: grid;
  grid-template-columns: 34px minmax(0, 1fr) auto;
  align-items: center;
  gap: 10px;
  color: ${({ $color }) => $color};
  padding: 10px;
  border: 1px solid color-mix(in srgb, ${({ $color }) => $color} 44%, transparent);
  border-radius: ${({ theme }) => theme.radius.small};
  background: color-mix(in srgb, ${({ $color }) => $color} 12%, rgba(255, 255, 255, 0.025));

  strong,
  span {
    display: block;
  }

  span {
    margin-top: 3px;
    color: ${({ theme }) => theme.colors.muted};
    font-size: 11px;
    text-transform: uppercase;
  }
`;

const ColorChip = styled.div`
  width: 26px;
  height: 26px;
  border-radius: 999px;
  background: currentColor;
  box-shadow: 0 0 18px currentColor;
`;

const Consciousness = styled.div`
  color: ${({ theme }) => theme.colors.green};
  font-size: 24px;
  font-weight: 780;
  text-shadow: 0 0 14px rgba(82, 255, 184, 0.48);
`;

const FollowRow = styled.div`
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 8px;
  align-items: center;
`;

const FollowButton = styled.button<{ $active: boolean }>`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border: 1px solid ${({ $active, theme }) => $active ? theme.colors.green : "rgba(132, 246, 255, 0.22)"};
  border-radius: ${({ theme }) => theme.radius.small};
  background: ${({ $active }) => $active ? "rgba(82, 255, 184, 0.14)" : "rgba(255, 255, 255, 0.035)"};
  color: ${({ $active, theme }) => $active ? theme.colors.green : theme.colors.text};
  cursor: pointer;
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  transition: all 140ms ease;

  svg {
    width: 14px;
    height: 14px;
  }

  &:hover {
    border-color: ${({ theme }) => theme.colors.green};
    background: rgba(82, 255, 184, 0.1);
  }
`;

const LineageBadge = styled.div`
  padding: 6px 10px;
  border: 1px solid rgba(158, 107, 255, 0.2);
  border-radius: ${({ theme }) => theme.radius.small};
  background: rgba(158, 107, 255, 0.06);

  span, strong { display: block; }
  span {
    color: ${({ theme }) => theme.colors.muted};
    font-size: 9px;
    text-transform: uppercase;
  }
  strong {
    font-size: 11px;
    margin-top: 2px;
    color: ${({ theme }) => theme.colors.purple};
  }
`;

const TraitList = styled.div`
  display: grid;
  gap: 9px;
`;

const TraitRow = styled.div`
  display: grid;
  grid-template-columns: 78px minmax(0, 1fr) 42px;
  align-items: center;
  gap: 8px;
  color: ${({ theme }) => theme.colors.muted};
  font-size: 11px;

  strong {
    color: ${({ theme }) => theme.colors.text};
    text-align: right;
  }
`;

const TraitBar = styled.div<{ $value: number; $color: string }>`
  height: 6px;
  border-radius: 999px;
  background:
    linear-gradient(90deg, ${({ $color, $value }) => `${$color} ${Math.max(2, Math.min(100, $value * 100))}%`}, transparent 0),
    rgba(255, 255, 255, 0.075);
  box-shadow: 0 0 10px ${({ $color }) => $color}55;
`;

const SignalGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
`;

const InfoCell = styled.div`
  min-width: 0;
  padding: 9px;
  border: 1px solid rgba(132, 246, 255, 0.16);
  border-radius: ${({ theme }) => theme.radius.small};
  background: rgba(255, 255, 255, 0.025);

  svg {
    width: 15px;
    height: 15px;
    color: ${({ theme }) => theme.colors.cyan};
  }

  span,
  strong {
    display: block;
  }

  span {
    margin-top: 7px;
    color: ${({ theme }) => theme.colors.muted};
    font-size: 10px;
    text-transform: uppercase;
  }

  strong {
    margin-top: 2px;
    overflow: hidden;
    font-size: 13px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
`;

const MemoryBlock = styled.div`
  padding: 10px;
  border: 1px solid rgba(255, 79, 216, 0.18);
  border-radius: ${({ theme }) => theme.radius.small};
  background: rgba(255, 79, 216, 0.035);
`;

const MemoryTitle = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 8px;
  color: ${({ theme }) => theme.colors.magenta};
  font-size: 11px;
  font-weight: 760;
  text-transform: uppercase;

  svg {
    width: 14px;
    height: 14px;
  }
`;

const MemoryLine = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 5px 0;
  color: ${({ theme }) => theme.colors.muted};
  font-size: 11px;

  strong {
    color: ${({ theme }) => theme.colors.text};
    font-weight: 620;
  }
`;

const EmptySelection = styled.div`
  display: grid;
  min-height: 280px;
  place-items: center;
  align-content: center;
  gap: 12px;
  color: ${({ theme }) => theme.colors.muted};
  text-transform: uppercase;
  font-size: 12px;
  letter-spacing: 0.08em;

  svg {
    width: 42px;
    height: 42px;
    color: ${({ theme }) => theme.colors.cyan};
    filter: drop-shadow(0 0 16px rgba(51, 246, 255, 0.36));
  }
`;
