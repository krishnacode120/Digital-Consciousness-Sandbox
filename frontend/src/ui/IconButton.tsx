import type { ButtonHTMLAttributes, ReactNode } from "react";
import styled, { css } from "styled-components";

type IconButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  active?: boolean;
  tone?: "cyan" | "magenta" | "green" | "amber" | "red";
  children: ReactNode;
};

export function IconButton({ active = false, tone = "cyan", children, ...props }: IconButtonProps) {
  return (
    <Button $active={active} $tone={tone} {...props}>
      {children}
    </Button>
  );
}

const Button = styled.button<{ $active: boolean; $tone: NonNullable<IconButtonProps["tone"]> }>`
  --tone: ${({ theme, $tone }) => theme.colors[$tone]};
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  min-width: 34px;
  min-height: 34px;
  padding: 8px 10px;
  color: ${({ theme }) => theme.colors.text};
  border: 1px solid color-mix(in srgb, var(--tone) 44%, transparent);
  border-radius: ${({ theme }) => theme.radius.small};
  background: rgba(255, 255, 255, 0.035);
  cursor: pointer;
  transition:
    transform 140ms ease,
    border-color 140ms ease,
    background 140ms ease,
    box-shadow 140ms ease;

  svg {
    width: 16px;
    height: 16px;
    flex: 0 0 auto;
  }

  &:hover {
    transform: translateY(-1px);
    border-color: var(--tone);
    box-shadow: 0 0 16px color-mix(in srgb, var(--tone) 25%, transparent);
  }

  &:active {
    transform: translateY(0);
  }

  ${({ $active }) =>
    $active &&
    css`
      background: color-mix(in srgb, var(--tone) 18%, rgba(255, 255, 255, 0.04));
      border-color: var(--tone);
      box-shadow: 0 0 18px color-mix(in srgb, var(--tone) 30%, transparent);
    `}
`;
