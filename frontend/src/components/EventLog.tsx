import { Radio } from "lucide-react";
import styled from "styled-components";
import type { EcosystemEvent, FossilSnapshot } from "../simulation/types";
import { FinePrint, Panel, PanelBody, PanelHeader, PanelTitle } from "../ui/Panel";

export function EventLog({ events, fossils }: { events: EcosystemEvent[]; fossils: FossilSnapshot[] }) {
  return (
    <Panel initial={{ opacity: 0, x: 14 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.4, delay: 0.1 }}>
      <PanelHeader>
        <PanelTitle>Digital Fossils</PanelTitle>
        <FinePrint>{fossils.length} recent records</FinePrint>
      </PanelHeader>
      <PanelBody>
        <LogList>
          {events.slice(0, 4).map((event) => (
            <LogItem key={`${event.tick}-${event.name}`}>
              <Radio />
              <div>
                <strong>{event.name}</strong>
                <span>T+{event.tick} / {Math.round(event.intensity * 100)}%</span>
              </div>
            </LogItem>
          ))}
          {fossils.slice(0, 6).map((fossil) => (
            <LogItem key={fossil.id} $color={fossil.color}>
              <FossilDot />
              <div>
                <strong>Extinct S-{fossil.species.toString().padStart(3, "0")}</strong>
                <span>{fossil.dominantTrait} / G{fossil.generation}</span>
              </div>
            </LogItem>
          ))}
        </LogList>
      </PanelBody>
    </Panel>
  );
}

const LogList = styled.div`
  display: grid;
  gap: 8px;
  max-height: 250px;
  overflow: auto;
  padding-right: 3px;
`;

const LogItem = styled.div<{ $color?: string }>`
  display: grid;
  grid-template-columns: 22px minmax(0, 1fr);
  align-items: center;
  gap: 8px;
  color: ${({ $color, theme }) => $color ?? theme.colors.amber};
  padding: 8px;
  border: 1px solid rgba(132, 246, 255, 0.14);
  border-radius: ${({ theme }) => theme.radius.small};
  background: rgba(255, 255, 255, 0.025);

  svg {
    width: 15px;
    height: 15px;
    color: ${({ theme }) => theme.colors.amber};
  }

  strong,
  span {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  strong {
    font-size: 12px;
  }

  span {
    margin-top: 2px;
    color: ${({ theme }) => theme.colors.muted};
    font-size: 10px;
    text-transform: uppercase;
  }
`;

const FossilDot = styled.span`
  width: 13px;
  height: 13px;
  border-radius: 999px;
  background: currentColor;
  color: inherit;
  box-shadow: 0 0 12px currentColor;
`;
