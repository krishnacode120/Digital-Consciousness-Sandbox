import { Biohazard, Bug, CloudLightning, Flame, Leaf, Snowflake, Sprout, Waves } from "lucide-react";
import styled from "styled-components";
import { postControl } from "../simulation/api";
import type { WorldSnapshot } from "../simulation/types";
import { FinePrint, Panel, PanelBody, PanelHeader, PanelTitle } from "../ui/Panel";

const ENV_ACTIONS: Array<{ action: string; icon: React.ReactNode; label: string; amount?: number }> = [
  { action: "seed_food", icon: <Sprout />, label: "Seed", amount: 220 },
  { action: "cool", icon: <Snowflake />, label: "Cool" },
  { action: "heat", icon: <Flame />, label: "Heat" },
  { action: "detox", icon: <Leaf />, label: "Detox" },
  { action: "toxic_pulse", icon: <Biohazard />, label: "Toxic" },
  { action: "meteor", icon: <CloudLightning />, label: "Meteor" },
  { action: "drought", icon: <Flame />, label: "Drought" },
  { action: "virus", icon: <Bug />, label: "Virus" },
  { action: "bloom", icon: <Waves />, label: "Bloom" },
];

export function EnvironmentControls({ world }: { world: WorldSnapshot | null }) {
  const influence = (action: string, amount?: number) => postControl({ influence: { action, amount } });
  const activeKind = world?.event?.kind ?? null;

  return (
    <Panel initial={{ opacity: 0, x: 14 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.4, delay: 0.05 }}>
      <PanelHeader>
        <PanelTitle>Environment</PanelTitle>
        <FinePrint>{world?.weather ?? "offline"}</FinePrint>
      </PanelHeader>
      <PanelBody>
        <ActionGrid>
          {ENV_ACTIONS.map(({ action, icon, label, amount }) => (
            <EnvButton
              key={action}
              type="button"
              $active={activeKind === action}
              onClick={() => influence(action, amount)}
            >
              {icon}
              {label}
            </EnvButton>
          ))}
        </ActionGrid>
      </PanelBody>
    </Panel>
  );
}

const ActionGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;

  @media (max-width: 1120px) {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
`;

const EnvButton = styled.button<{ $active?: boolean }>`
  display: grid;
  min-width: 0;
  min-height: 58px;
  place-items: center;
  gap: 5px;
  padding: 7px 5px;
  color: ${({ theme }) => theme.colors.text};
  border: 1px solid ${({ $active, theme }) => $active ? theme.colors.cyan : "rgba(132, 246, 255, 0.22)"};
  border-radius: ${({ theme }) => theme.radius.small};
  background: ${({ $active }) => $active ? "rgba(51, 246, 255, 0.12)" : "rgba(255, 255, 255, 0.035)"};
  cursor: pointer;
  font-size: 10px;
  font-weight: 720;
  text-transform: uppercase;
  transition:
    transform 140ms ease,
    border-color 140ms ease,
    background 140ms ease,
    box-shadow 140ms ease;

  svg {
    width: 17px;
    height: 17px;
    color: ${({ $active, theme }) => $active ? theme.colors.green : theme.colors.cyan};
    filter: drop-shadow(0 0 8px ${({ $active }) => $active ? "rgba(82, 255, 184, 0.5)" : "rgba(51, 246, 255, 0.38)"});
  }

  ${({ $active }) => $active && `
    box-shadow: 0 0 16px rgba(51, 246, 255, 0.2), inset 0 0 12px rgba(51, 246, 255, 0.06);
  `}

  &:hover {
    transform: translateY(-1px);
    border-color: ${({ theme }) => theme.colors.cyan};
    background: rgba(51, 246, 255, 0.08);
  }
`;
