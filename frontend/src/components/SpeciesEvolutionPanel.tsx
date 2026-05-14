import { GitBranch, Orbit, Waves } from "lucide-react";
import styled from "styled-components";
import type { SpeciesSnapshot } from "../simulation/types";
import { FinePrint, Panel, PanelBody, PanelHeader, PanelTitle } from "../ui/Panel";

export function SpeciesEvolutionPanel({ species }: { species: SpeciesSnapshot[] }) {
  const living = species.filter((item) => item.count > 0).slice(0, 10);

  return (
    <Panel initial={{ opacity: 0, x: -14 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.4, delay: 0.05 }}>
      <PanelHeader>
        <PanelTitle>Species Evolution</PanelTitle>
        <FinePrint>{living.length} active branches</FinePrint>
      </PanelHeader>
      <PanelBody>
        <BranchList>
          {living.map((item, index) => (
            <SpeciesRow key={item.id} $color={item.color}>
              <BranchStem $depth={Math.min(index, 5)} />
              <SpeciesCore>
                <SpeciesTop>
                  <strong>S-{item.id.toString().padStart(3, "0")}</strong>
                  <span>{item.label}</span>
                </SpeciesTop>
                <SpeciesMeta>
                  <span>
                    <Orbit />
                    {item.count}
                  </span>
                  <span>
                    <GitBranch />
                    G{item.generation}
                  </span>
                  <span>
                    <Waves />
                    {(item.consciousness * 100).toFixed(0)}%
                  </span>
                </SpeciesMeta>
              </SpeciesCore>
            </SpeciesRow>
          ))}
        </BranchList>
      </PanelBody>
    </Panel>
  );
}

const BranchList = styled.div`
  display: grid;
  gap: 8px;
`;

const SpeciesRow = styled.div<{ $color: string }>`
  display: grid;
  grid-template-columns: 28px minmax(0, 1fr);
  align-items: stretch;
  min-height: 54px;
  border: 1px solid color-mix(in srgb, ${({ $color }) => $color} 36%, transparent);
  border-radius: ${({ theme }) => theme.radius.small};
  background: linear-gradient(90deg, color-mix(in srgb, ${({ $color }) => $color} 13%, transparent), rgba(255, 255, 255, 0.025));
`;

const BranchStem = styled.div<{ $depth: number }>`
  position: relative;

  &::before {
    content: "";
    position: absolute;
    top: 0;
    bottom: 0;
    left: ${({ $depth }) => 8 + $depth * 2}px;
    width: 1px;
    background: rgba(244, 251, 255, 0.24);
  }

  &::after {
    content: "";
    position: absolute;
    top: 50%;
    left: ${({ $depth }) => 8 + $depth * 2}px;
    width: 14px;
    height: 1px;
    background: rgba(244, 251, 255, 0.24);
  }
`;

const SpeciesCore = styled.div`
  min-width: 0;
  padding: 9px 10px 8px 0;
`;

const SpeciesTop = styled.div`
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;

  strong {
    font-size: 13px;
  }

  span {
    color: ${({ theme }) => theme.colors.muted};
    font-size: 11px;
    text-transform: uppercase;
  }
`;

const SpeciesMeta = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 8px;
  color: ${({ theme }) => theme.colors.muted};
  font-size: 11px;

  span {
    display: inline-flex;
    align-items: center;
    gap: 4px;
  }

  svg {
    width: 12px;
    height: 12px;
  }
`;
