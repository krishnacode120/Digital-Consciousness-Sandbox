import { useEffect, useRef } from "react";
import styled from "styled-components";
import { useSimulationStore } from "../store/simulationStore";
import { FinePrint, Panel, PanelBody, PanelHeader, PanelTitle } from "../ui/Panel";

const CHART_HEIGHT = 120;
const LINE_COLORS = {
  organisms: "#33f6ff",
  species: "#ff4fd8",
  consciousness: "#52ffb8",
};

export function PopulationChart() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const populationHistory = useSimulationStore((state) => state.populationHistory);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = CHART_HEIGHT * dpr;
    ctx.scale(dpr, dpr);
    const w = rect.width;
    const h = CHART_HEIGHT;

    ctx.clearRect(0, 0, w, h);

    if (populationHistory.length < 2) {
      ctx.fillStyle = "rgba(139, 167, 182, 0.4)";
      ctx.font = "11px Inter, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("Collecting data…", w / 2, h / 2);
      return;
    }

    const data = populationHistory;
    const maxOrg = Math.max(1, ...data.map((p) => p.organisms));
    const maxSpec = Math.max(1, ...data.map((p) => p.species));
    const xStep = w / (data.length - 1);

    const drawLine = (
      key: "organisms" | "species" | "consciousness",
      max: number,
      color: string,
      fillAlpha: number,
    ) => {
      ctx.beginPath();
      data.forEach((point, i) => {
        const x = i * xStep;
        const val = key === "consciousness" ? point[key] : point[key];
        const y = h - (val / max) * (h - 8) - 4;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Gradient fill
      ctx.lineTo((data.length - 1) * xStep, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      const gradient = ctx.createLinearGradient(0, 0, 0, h);
      gradient.addColorStop(0, color + Math.round(fillAlpha * 255).toString(16).padStart(2, "0"));
      gradient.addColorStop(1, color + "00");
      ctx.fillStyle = gradient;
      ctx.fill();
    };

    drawLine("organisms", maxOrg, LINE_COLORS.organisms, 0.12);
    drawLine("species", maxSpec, LINE_COLORS.species, 0.08);
    drawLine("consciousness", 1.0, LINE_COLORS.consciousness, 0.06);

    // Legend dots
    const legends: Array<[string, string]> = [
      ["Pop", LINE_COLORS.organisms],
      ["Spc", LINE_COLORS.species],
      ["Mind", LINE_COLORS.consciousness],
    ];
    let lx = 6;
    ctx.font = "10px Inter, sans-serif";
    legends.forEach(([label, color]) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(lx + 4, 10, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(244, 251, 255, 0.6)";
      ctx.textAlign = "left";
      ctx.fillText(label, lx + 10, 13);
      lx += ctx.measureText(label).width + 20;
    });
  }, [populationHistory]);

  return (
    <Panel initial={{ opacity: 0, x: -14 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.4, delay: 0.1 }}>
      <PanelHeader>
        <PanelTitle>Population Timeline</PanelTitle>
        <FinePrint>{populationHistory.length} samples</FinePrint>
      </PanelHeader>
      <PanelBody>
        <ChartCanvas ref={canvasRef} height={CHART_HEIGHT} />
      </PanelBody>
    </Panel>
  );
}

const ChartCanvas = styled.canvas`
  width: 100%;
  height: ${CHART_HEIGHT}px;
  border-radius: ${({ theme }) => theme.radius.small};
  background: rgba(255, 255, 255, 0.02);
  border: 1px solid rgba(132, 246, 255, 0.12);
`;
