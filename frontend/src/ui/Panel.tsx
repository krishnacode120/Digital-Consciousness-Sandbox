import { motion } from "framer-motion";
import styled from "styled-components";

export const Panel = styled(motion.section)`
  min-width: 0;
  border: 1px solid ${({ theme }) => theme.colors.line};
  border-radius: ${({ theme }) => theme.radius.panel};
  background:
    linear-gradient(180deg, rgba(255, 255, 255, 0.035), rgba(255, 255, 255, 0.008)),
    ${({ theme }) => theme.colors.panel};
  box-shadow: ${({ theme }) => theme.shadow.panel};
  backdrop-filter: blur(18px);
`;

export const PanelHeader = styled.header`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 14px 10px;
  border-bottom: 1px solid rgba(132, 246, 255, 0.13);
`;

export const PanelTitle = styled.h2`
  margin: 0;
  color: ${({ theme }) => theme.colors.text};
  font-size: 12px;
  font-weight: 760;
  line-height: 1.2;
  text-transform: uppercase;
  letter-spacing: 0.08em;
`;

export const PanelBody = styled.div`
  padding: 14px;
`;

export const FinePrint = styled.span`
  color: ${({ theme }) => theme.colors.muted};
  font-size: 11px;
  line-height: 1.3;
`;
