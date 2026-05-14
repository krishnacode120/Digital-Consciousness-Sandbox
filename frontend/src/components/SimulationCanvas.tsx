import { Canvas, ThreeEvent, useFrame, useThree } from "@react-three/fiber";
import { useCallback, useEffect, useMemo, useRef } from "react";
import styled from "styled-components";
import * as THREE from "three";
import type { FoodSnapshot, OrganismSnapshot, SignalSnapshot, SimulationSnapshot } from "../simulation/types";
import { useSimulationStore } from "../store/simulationStore";

type SimulationCanvasProps = {
  snapshot: SimulationSnapshot | null;
  selectedId: number | null;
};

export function SimulationCanvas({ snapshot, selectedId }: SimulationCanvasProps) {
  const selectOrganism = useSimulationStore((state) => state.selectOrganism);

  return (
    <CanvasWrap>
      <Canvas
        orthographic
        camera={{ position: [0, 0, 170], zoom: 5, near: 0.1, far: 500 }}
        dpr={[1, 2]}
        gl={{ antialias: true, powerPreference: "high-performance" }}
      >
        <color attach="background" args={["#020208"]} />
        <RaycasterTuner />
        <CameraRig worldWidth={snapshot?.world.width ?? 180} worldHeight={snapshot?.world.height ?? 110} />
        <ZoomPanControls />
        <ambientLight intensity={0.7} />
        <pointLight position={[0, 0, 60]} intensity={1.5} color="#33f6ff" />
        {snapshot && (
          <WorldScene
            snapshot={snapshot}
            selectedId={selectedId}
            onSelect={(id) => selectOrganism(id)}
          />
        )}
      </Canvas>
      {!snapshot && <BootOverlay>Awaiting ecosystem stream</BootOverlay>}
    </CanvasWrap>
  );
}

function RaycasterTuner() {
  const { raycaster } = useThree();

  useEffect(() => {
    raycaster.params.Points = { threshold: 2.4 };
  }, [raycaster]);

  return null;
}

function ZoomPanControls() {
  const { camera, gl } = useThree();
  const isDragging = useRef(false);
  const lastMouse = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const canvas = gl.domElement;

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      if ("zoom" in camera) {
        const ortho = camera as THREE.OrthographicCamera;
        const factor = e.deltaY > 0 ? 0.9 : 1.1;
        ortho.zoom = Math.max(1, Math.min(ortho.zoom * factor, 40));
        ortho.updateProjectionMatrix();
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.button === 1 || (e.button === 0 && e.shiftKey)) {
        isDragging.current = true;
        lastMouse.current = { x: e.clientX, y: e.clientY };
        canvas.style.cursor = "grabbing";
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!isDragging.current) return;
      if ("zoom" in camera) {
        const ortho = camera as THREE.OrthographicCamera;
        const dx = (e.clientX - lastMouse.current.x) / ortho.zoom;
        const dy = (e.clientY - lastMouse.current.y) / ortho.zoom;
        camera.position.x -= dx;
        camera.position.y += dy;
        lastMouse.current = { x: e.clientX, y: e.clientY };
      }
    };

    const onPointerUp = () => {
      isDragging.current = false;
      canvas.style.cursor = "";
    };

    canvas.addEventListener("wheel", onWheel, { passive: false });
    canvas.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);

    return () => {
      canvas.removeEventListener("wheel", onWheel);
      canvas.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
    };
  }, [camera, gl]);

  return null;
}

function CameraRig({ worldWidth, worldHeight }: { worldWidth: number; worldHeight: number }) {
  const { camera, size } = useThree();
  const followSelected = useSimulationStore((state) => state.followSelected);
  const snapshot = useSimulationStore((state) => state.snapshot);
  const selectedId = useSimulationStore((state) => state.selectedId);

  useEffect(() => {
    if ("zoom" in camera) {
      camera.zoom = Math.min(size.width / (worldWidth * 1.16), size.height / (worldHeight * 1.18));
      camera.position.set(0, 0, 170);
      camera.updateProjectionMatrix();
    }
  }, [camera, size.height, size.width, worldHeight, worldWidth]);

  useFrame(() => {
    if (!followSelected || selectedId === null || !snapshot) return;
    const organism = snapshot.organisms.find((o) => o.id === selectedId);
    if (!organism) return;
    const tx = organism.x - worldWidth / 2;
    const ty = organism.y - worldHeight / 2;
    camera.position.x += (tx - camera.position.x) * 0.08;
    camera.position.y += (ty - camera.position.y) * 0.08;
  });

  return null;
}

function WorldScene({
  snapshot,
  selectedId,
  onSelect,
}: {
  snapshot: SimulationSnapshot;
  selectedId: number | null;
  onSelect: (id: number) => void;
}) {
  const selected = snapshot.organisms.find((organism) => organism.id === selectedId) ?? null;
  const world = snapshot.world;

  return (
    <group>
      <ClimatePlane width={world.width} height={world.height} dayPhase={world.dayPhase} toxicity={world.toxicity} />
      <HoloGrid width={world.width} height={world.height} />
      <FoodField food={snapshot.food} worldWidth={world.width} worldHeight={world.height} />
      <TrailField organisms={snapshot.organisms} worldWidth={world.width} worldHeight={world.height} />
      <SignalField signals={snapshot.signals} worldWidth={world.width} worldHeight={world.height} />
      <OrganismField organisms={snapshot.organisms} worldWidth={world.width} worldHeight={world.height} onSelect={onSelect} />
      {selected && <SelectedHalo organism={selected} worldWidth={world.width} worldHeight={world.height} />}
      {world.event && (
        <EventHalo
          x={world.event.x}
          y={world.event.y}
          worldWidth={world.width}
          worldHeight={world.height}
          intensity={world.event.intensity}
        />
      )}
    </group>
  );
}

function ClimatePlane({
  width,
  height,
  dayPhase,
  toxicity,
}: {
  width: number;
  height: number;
  dayPhase: number;
  toxicity: number;
}) {
  const color = new THREE.Color().setHSL(0.52 - toxicity * 0.22, 0.72, 0.05 + dayPhase * 0.045);
  return (
    <mesh position={[0, 0, -1.6]}>
      <planeGeometry args={[width, height, 1, 1]} />
      <meshBasicMaterial color={color} transparent opacity={0.9} />
    </mesh>
  );
}

function HoloGrid({ width, height }: { width: number; height: number }) {
  const geometry = useMemo(() => {
    const positions: number[] = [];
    const step = 10;
    for (let x = -width / 2; x <= width / 2; x += step) {
      positions.push(x, -height / 2, -0.9, x, height / 2, -0.9);
    }
    for (let y = -height / 2; y <= height / 2; y += step) {
      positions.push(-width / 2, y, -0.9, width / 2, y, -0.9);
    }
    const grid = new THREE.BufferGeometry();
    grid.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    return grid;
  }, [height, width]);

  return (
    <lineSegments geometry={geometry}>
      <lineBasicMaterial color="#33f6ff" transparent opacity={0.14} />
    </lineSegments>
  );
}

/* ---------- Ref-based buffer reuse for high-frequency updates ---------- */

const MAX_FOOD = 3200;
const MAX_ORGANISMS = 1400;
const MAX_SIGNALS = 500;

function FoodField({ food, worldWidth, worldHeight }: { food: FoodSnapshot[]; worldWidth: number; worldHeight: number }) {
  const geometryRef = useRef<THREE.BufferGeometry>(null);
  const positionsRef = useRef(new Float32Array(MAX_FOOD * 3));
  const colorsRef = useRef(new Float32Array(MAX_FOOD * 3));
  const sizesRef = useRef(new Float32Array(MAX_FOOD));
  const consciousnessRef = useRef(new Float32Array(MAX_FOOD));

  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(positionsRef.current, 3));
    g.setAttribute("color", new THREE.BufferAttribute(colorsRef.current, 3));
    g.setAttribute("size", new THREE.BufferAttribute(sizesRef.current, 1));
    g.setAttribute("consciousness", new THREE.BufferAttribute(consciousnessRef.current, 1));
    g.setDrawRange(0, 0);
    return g;
  }, []);

  useEffect(() => {
    const positions = positionsRef.current;
    const colors = colorsRef.current;
    const sizes = sizesRef.current;
    const consciousness = consciousnessRef.current;
    const count = Math.min(food.length, MAX_FOOD);

    for (let i = 0; i < count; i++) {
      const item = food[i];
      positions[i * 3] = item.x - worldWidth / 2;
      positions[i * 3 + 1] = item.y - worldHeight / 2;
      positions[i * 3 + 2] = -0.2;
      const color = new THREE.Color().setHSL(0.39 + Math.min(item.energy, 24) / 260, 0.9, 0.52);
      colors[i * 3] = color.r;
      colors[i * 3 + 1] = color.g;
      colors[i * 3 + 2] = color.b;
      sizes[i] = 1.8 + Math.min(item.energy, 28) * 0.055;
      consciousness[i] = 0.2;
    }

    geometry.setDrawRange(0, count);
    geometry.attributes.position.needsUpdate = true;
    geometry.attributes.color.needsUpdate = true;
    geometry.attributes.size.needsUpdate = true;
    geometry.attributes.consciousness.needsUpdate = true;
  }, [food, worldHeight, worldWidth, geometry]);

  return (
    <points geometry={geometry}>
      <ParticleMaterial kind="food" />
    </points>
  );
}

function OrganismField({
  organisms,
  worldWidth,
  worldHeight,
  onSelect,
}: {
  organisms: OrganismSnapshot[];
  worldWidth: number;
  worldHeight: number;
  onSelect: (id: number) => void;
}) {
  const positionsRef = useRef(new Float32Array(MAX_ORGANISMS * 3));
  const colorsRef = useRef(new Float32Array(MAX_ORGANISMS * 3));
  const sizesRef = useRef(new Float32Array(MAX_ORGANISMS));
  const consciousnessRef = useRef(new Float32Array(MAX_ORGANISMS));

  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(positionsRef.current, 3));
    g.setAttribute("color", new THREE.BufferAttribute(colorsRef.current, 3));
    g.setAttribute("size", new THREE.BufferAttribute(sizesRef.current, 1));
    g.setAttribute("consciousness", new THREE.BufferAttribute(consciousnessRef.current, 1));
    g.setDrawRange(0, 0);
    return g;
  }, []);

  useEffect(() => {
    const positions = positionsRef.current;
    const colors = colorsRef.current;
    const sizes = sizesRef.current;
    const consciousness = consciousnessRef.current;
    const count = Math.min(organisms.length, MAX_ORGANISMS);

    for (let i = 0; i < count; i++) {
      const organism = organisms[i];
      positions[i * 3] = organism.x - worldWidth / 2;
      positions[i * 3 + 1] = organism.y - worldHeight / 2;
      positions[i * 3 + 2] = 0.5 + organism.consciousness * 2.5;
      const color = new THREE.Color(organism.color);
      colors[i * 3] = color.r;
      colors[i * 3 + 1] = color.g;
      colors[i * 3 + 2] = color.b;
      sizes[i] = 3.0 + organism.health * 1.6 + organism.consciousness * 2.4 + Math.min(organism.energy, 140) * 0.006;
      consciousness[i] = organism.consciousness;
    }

    geometry.setDrawRange(0, count);
    geometry.attributes.position.needsUpdate = true;
    geometry.attributes.color.needsUpdate = true;
    geometry.attributes.size.needsUpdate = true;
    geometry.attributes.consciousness.needsUpdate = true;
  }, [organisms, worldHeight, worldWidth, geometry]);

  const organismsRef = useRef(organisms);
  organismsRef.current = organisms;

  const handlePointerDown = useCallback((event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation();
    if (typeof event.index === "number") {
      const organism = organismsRef.current[event.index];
      if (organism) {
        onSelect(organism.id);
      }
    }
  }, [onSelect]);

  return (
    <points geometry={geometry} onPointerDown={handlePointerDown}>
      <ParticleMaterial kind="organism" />
    </points>
  );
}

function SignalField({ signals, worldWidth, worldHeight }: { signals: SignalSnapshot[]; worldWidth: number; worldHeight: number }) {
  const positionsRef = useRef(new Float32Array(MAX_SIGNALS * 3));
  const colorsRef = useRef(new Float32Array(MAX_SIGNALS * 3));
  const sizesRef = useRef(new Float32Array(MAX_SIGNALS));
  const consciousnessRef = useRef(new Float32Array(MAX_SIGNALS));

  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(positionsRef.current, 3));
    g.setAttribute("color", new THREE.BufferAttribute(colorsRef.current, 3));
    g.setAttribute("size", new THREE.BufferAttribute(sizesRef.current, 1));
    g.setAttribute("consciousness", new THREE.BufferAttribute(consciousnessRef.current, 1));
    g.setDrawRange(0, 0);
    return g;
  }, []);

  useEffect(() => {
    const positions = positionsRef.current;
    const colors = colorsRef.current;
    const sizes = sizesRef.current;
    const consciousness = consciousnessRef.current;
    const count = Math.min(signals.length, MAX_SIGNALS);

    for (let i = 0; i < count; i++) {
      const signal = signals[i];
      positions[i * 3] = signal.x - worldWidth / 2;
      positions[i * 3 + 1] = signal.y - worldHeight / 2;
      positions[i * 3 + 2] = 0.1;
      const color = new THREE.Color().setHSL(signal.hue, 0.85, 0.58);
      colors[i * 3] = color.r;
      colors[i * 3 + 1] = color.g;
      colors[i * 3 + 2] = color.b;
      sizes[i] = Math.max(8, signal.radius * 1.05);
      consciousness[i] = signal.strength;
    }

    geometry.setDrawRange(0, count);
    geometry.attributes.position.needsUpdate = true;
    geometry.attributes.color.needsUpdate = true;
    geometry.attributes.size.needsUpdate = true;
    geometry.attributes.consciousness.needsUpdate = true;
  }, [signals, worldHeight, worldWidth, geometry]);

  return (
    <points geometry={geometry}>
      <ParticleMaterial kind="signal" />
    </points>
  );
}

function TrailField({
  organisms,
  worldWidth,
  worldHeight,
}: {
  organisms: OrganismSnapshot[];
  worldWidth: number;
  worldHeight: number;
}) {
  const positionsRef = useRef(new Float32Array(MAX_ORGANISMS * 6));
  const colorsRef = useRef(new Float32Array(MAX_ORGANISMS * 6));

  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(positionsRef.current, 3));
    g.setAttribute("color", new THREE.BufferAttribute(colorsRef.current, 3));
    g.setDrawRange(0, 0);
    return g;
  }, []);

  useEffect(() => {
    const positions = positionsRef.current;
    const colors = colorsRef.current;
    const count = Math.min(organisms.length, MAX_ORGANISMS);

    for (let i = 0; i < count; i++) {
      const organism = organisms[i];
      const x = organism.x - worldWidth / 2;
      const y = organism.y - worldHeight / 2;
      const length = 1.8 + organism.traits.speed * 1.8;
      positions[i * 6] = x;
      positions[i * 6 + 1] = y;
      positions[i * 6 + 2] = 0;
      positions[i * 6 + 3] = x - organism.vx * length;
      positions[i * 6 + 4] = y - organism.vy * length;
      positions[i * 6 + 5] = -0.05;
      const color = new THREE.Color(organism.color);
      colors[i * 6] = color.r;
      colors[i * 6 + 1] = color.g;
      colors[i * 6 + 2] = color.b;
      colors[i * 6 + 3] = color.r * 0.16;
      colors[i * 6 + 4] = color.g * 0.16;
      colors[i * 6 + 5] = color.b * 0.16;
    }

    geometry.setDrawRange(0, count * 2);
    geometry.attributes.position.needsUpdate = true;
    geometry.attributes.color.needsUpdate = true;
  }, [organisms, worldHeight, worldWidth, geometry]);

  return (
    <lineSegments geometry={geometry}>
      <lineBasicMaterial vertexColors transparent opacity={0.26} blending={THREE.AdditiveBlending} />
    </lineSegments>
  );
}

function SelectedHalo({
  organism,
  worldWidth,
  worldHeight,
}: {
  organism: OrganismSnapshot;
  worldWidth: number;
  worldHeight: number;
}) {
  const ring = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (ring.current) {
      const pulse = 1 + Math.sin(clock.elapsedTime * 4) * 0.08;
      ring.current.scale.setScalar(pulse);
    }
  });

  return (
    <mesh ref={ring} position={[organism.x - worldWidth / 2, organism.y - worldHeight / 2, 4]}>
      <ringGeometry args={[2.8, 3.35, 48]} />
      <meshBasicMaterial color="#f4fbff" transparent opacity={0.86} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} />
    </mesh>
  );
}

function EventHalo({
  x,
  y,
  worldWidth,
  worldHeight,
  intensity,
}: {
  x: number;
  y: number;
  worldWidth: number;
  worldHeight: number;
  intensity: number;
}) {
  const mesh = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (mesh.current) {
      mesh.current.rotation.z = clock.elapsedTime * 0.12;
      mesh.current.scale.setScalar(1 + Math.sin(clock.elapsedTime * 1.8) * 0.04);
    }
  });

  return (
    <mesh ref={mesh} position={[x - worldWidth / 2, y - worldHeight / 2, 1.8]}>
      <ringGeometry args={[10 * intensity, 12.5 * intensity, 72]} />
      <meshBasicMaterial color="#ff4d6d" transparent opacity={0.34} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} />
    </mesh>
  );
}

function ParticleMaterial({ kind }: { kind: "organism" | "food" | "signal" }) {
  const material = useRef<THREE.ShaderMaterial>(null);
  const uniforms = useMemo(() => ({ uTime: { value: 0 }, uKind: { value: kind === "signal" ? 2 : kind === "food" ? 1 : 0 } }), [kind]);

  useFrame(({ clock }) => {
    if (material.current) {
      material.current.uniforms.uTime.value = clock.elapsedTime;
    }
  });

  return (
    <shaderMaterial
      ref={material}
      uniforms={uniforms}
      transparent
      depthWrite={false}
      vertexColors
      blending={THREE.AdditiveBlending}
      vertexShader={`
        attribute float size;
        attribute float consciousness;
        varying vec3 vColor;
        varying float vPulse;
        uniform float uTime;
        uniform int uKind;
        void main() {
          vColor = color;
          vPulse = consciousness;
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          float pulse = 1.0 + sin(uTime * (1.8 + vPulse) + position.x * 0.07) * 0.08;
          gl_PointSize = size * pulse * (uKind == 2 ? 0.58 : 1.0);
          gl_Position = projectionMatrix * mvPosition;
        }
      `}
      fragmentShader={`
        varying vec3 vColor;
        varying float vPulse;
        uniform int uKind;
        void main() {
          vec2 uv = gl_PointCoord - vec2(0.5);
          float d = length(uv);
          if (d > 0.5) discard;
          float alpha;
          if (uKind == 2) {
            float ring = smoothstep(0.34, 0.39, d) * (1.0 - smoothstep(0.45, 0.5, d));
            alpha = ring * (0.035 + vPulse * 0.18);
          } else if (uKind == 1) {
            float core = 1.0 - smoothstep(0.04, 0.42, d);
            float aura = 1.0 - smoothstep(0.13, 0.5, d);
            alpha = core * 0.34 + aura * 0.13;
          } else {
            float core = 1.0 - smoothstep(0.05, 0.48, d);
            float aura = 1.0 - smoothstep(0.16, 0.5, d);
            alpha = core * 0.54 + aura * (0.1 + vPulse * 0.24);
          }
          vec3 glow = vColor * (0.82 + vPulse * 0.58);
          gl_FragColor = vec4(glow, alpha);
        }
      `}
    />
  );
}

const CanvasWrap = styled.div`
  position: relative;
  width: 100%;
  height: 100%;
  min-height: 420px;
  overflow: hidden;
  border: 1px solid rgba(132, 246, 255, 0.24);
  border-radius: ${({ theme }) => theme.radius.panel};
  background: #020208;
  box-shadow:
    inset 0 0 42px rgba(51, 246, 255, 0.08),
    0 0 32px rgba(255, 79, 216, 0.08);
`;

const BootOverlay = styled.div`
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  color: ${({ theme }) => theme.colors.muted};
  font-size: 13px;
  text-transform: uppercase;
  letter-spacing: 0.12em;
`;
