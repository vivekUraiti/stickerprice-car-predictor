"use client";

import * as React from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { m, useReducedMotion } from "motion/react";
import * as THREE from "three";
import { useMarket } from "@/lib/MarketContext";
import { formatMoney, formatNumber } from "@/lib/format";
import type { InsightsData } from "@/lib/types";
import { StudioCanvas, type PointerRefState } from "@/components/three/StudioCanvas";
import { useThreeTheme } from "@/components/three/theme";

type LandscapeView = "age" | "mileage" | "makes";
type MakeMode = "min_500_listings" | "all" | "most_common";

interface BarCell {
  id: string;
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  isMedianOrPrimary: boolean;
  label: string;
  sublabel: string;
  valueUsd: number;
  count: number;
}

interface MarketLandscape3DProps {
  data: InsightsData;
  makeMode: MakeMode;
  onMakeModeChange: (mode: MakeMode) => void;
}

const MAX_INSTANCES = 40;

function InstancedLandscape({
  cells,
  pointerRef,
  hoveredIdx,
  onHover,
}: {
  cells: BarCell[];
  pointerRef: React.MutableRefObject<PointerRefState>;
  hoveredIdx: number | null;
  onHover: (idx: number | null) => void;
}) {
  const theme = useThreeTheme();
  const { invalidate } = useThree();
  const plinthRef = useRef<THREE.Group>(null);
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const currentHeightsRef = useRef<Float32Array>(new Float32Array(MAX_INSTANCES));
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const colorTmp = useMemo(() => new THREE.Color(), []);

  useEffect(() => {
    invalidate();
  }, [cells, hoveredIdx, theme.isDark, invalidate]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    let needsMore = false;

    // Subtle mouse-follow isometric tilt on the plinth
    if (plinthRef.current) {
      const targetRotY = pointerRef.current.x * 0.24 - 0.34;
      const targetRotX = pointerRef.current.y * 0.08 + 0.04;
      const nextY = THREE.MathUtils.damp(plinthRef.current.rotation.y, targetRotY, 7, dt);
      const nextX = THREE.MathUtils.damp(plinthRef.current.rotation.x, targetRotX, 7, dt);
      if (Math.abs(nextY - targetRotY) > 0.001 || Math.abs(nextX - targetRotX) > 0.001) {
        needsMore = true;
      }
      plinthRef.current.rotation.y = nextY;
      plinthRef.current.rotation.x = nextX;
    }

    const mesh = meshRef.current;
    if (mesh) {
      mesh.count = cells.length;
      for (let i = 0; i < cells.length; i++) {
        const cell = cells[i];
        const prevH = currentHeightsRef.current[i] || 0.02;
        const nextH = THREE.MathUtils.damp(prevH, cell.height, 8, dt);
        currentHeightsRef.current[i] = nextH;
        if (Math.abs(nextH - cell.height) > 0.002) {
          needsMore = true;
        }

        dummy.position.set(cell.x, nextH / 2 + 0.015, cell.z);
        dummy.scale.set(cell.width, Math.max(0.02, nextH), cell.depth);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);

        if (hoveredIdx === i) {
          colorTmp.set(theme.signal);
        } else if (cell.isMedianOrPrimary) {
          colorTmp.set(theme.accent);
        } else {
          colorTmp.set(theme.clay);
        }
        mesh.setColorAt(i, colorTmp);
      }
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }

    if (needsMore) {
      invalidate();
    }
  });

  return (
    <group ref={plinthRef} rotation={[0.04, -0.34, 0]}>
      <ambientLight intensity={theme.ambientIntensity} />
      <directionalLight position={[6, 9, 6]} intensity={theme.keyIntensity} />
      <directionalLight position={[-6, 5, -4]} intensity={theme.fillIntensity} />

      <gridHelper
        args={[7.8, 16, theme.gridPrimary, theme.gridSecondary]}
        position={[0, 0.002, 0]}
      />

      {/* Base plinth slab */}
      <mesh position={[0, -0.045, 0]}>
        <boxGeometry args={[7.4, 0.08, 3.6]} />
        <meshStandardMaterial color={theme.claySecondary} roughness={0.85} />
      </mesh>

      {/* Single draw-call InstancedMesh matrix */}
      <instancedMesh
        ref={meshRef}
        args={[undefined, undefined, MAX_INSTANCES]}
        onPointerMove={(e) => {
          e.stopPropagation();
          if (typeof e.instanceId === "number" && e.instanceId < cells.length) {
            if (hoveredIdx !== e.instanceId) {
              onHover(e.instanceId);
              invalidate();
            }
          }
        }}
        onPointerOut={() => {
          onHover(null);
          invalidate();
        }}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial roughness={0.48} metalness={0.05} />
      </instancedMesh>
    </group>
  );
}

export function MarketLandscape3D({
  data,
  makeMode,
  onMakeModeChange,
}: MarketLandscape3DProps) {
  const { market, isRussia } = useMarket();
  const reduced = useReducedMotion();
  const [view, setView] = useState<LandscapeView>("age");
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const cells = useMemo<BarCell[]>(() => {
    const out: BarCell[] = [];
    const maxHeight = 1.9;

    if (view === "age") {
      const slice = data.price_by_age.slice(0, 12);
      const maxVal = Math.max(...slice.map((r) => r.p75), 1);
      const spanX = 6.2;
      slice.forEach((row, xi) => {
        const x = (xi / Math.max(1, slice.length - 1) - 0.5) * spanX;
        const tiers: Array<{ key: string; z: number; val: number; primary: boolean }> = [
          { key: "P25", z: 0.78, val: row.p25, primary: false },
          { key: "Median", z: 0, val: row.median_price, primary: true },
          { key: "P75", z: -0.78, val: row.p75, primary: false },
        ];
        tiers.forEach((t) => {
          out.push({
            id: `age-${row.age}-${t.key}`,
            x,
            z: t.z,
            width: 0.36,
            depth: 0.48,
            height: Math.max(0.08, (t.val / maxVal) * maxHeight),
            isMedianOrPrimary: t.primary,
            label: `Age ${row.age} yrs (${row.year})`,
            sublabel: t.key,
            valueUsd: t.val,
            count: row.count,
          });
        });
      });
    } else if (view === "mileage") {
      const slice = data.price_by_mileage_band;
      const maxVal = Math.max(...slice.map((r) => r.p75), 1);
      const spanX = 6.0;
      slice.forEach((row, xi) => {
        const x = (xi / Math.max(1, slice.length - 1) - 0.5) * spanX;
        const tiers: Array<{ key: string; z: number; val: number; primary: boolean }> = [
          { key: "P25", z: 0.78, val: row.p25, primary: false },
          { key: "Median", z: 0, val: row.median_price, primary: true },
          { key: "P75", z: -0.78, val: row.p75, primary: false },
        ];
        tiers.forEach((t) => {
          out.push({
            id: `mi-${row.label}-${t.key}`,
            x,
            z: t.z,
            width: 0.4,
            depth: 0.48,
            height: Math.max(0.08, (t.val / maxVal) * maxHeight),
            isMedianOrPrimary: t.primary,
            label: row.label.includes("km") || row.label.includes("mi") ? row.label : `${row.label} ${isRussia ? "km" : "mi"}`,
            sublabel: t.key,
            valueUsd: t.val,
            count: row.count,
          });
        });
      });
    } else {
      const slice = data.top_makes[makeMode].slice(0, 15);
      const maxVal = Math.max(...slice.map((r) => r.median_price), 1);
      const cols = 5;
      const rows = Math.ceil(slice.length / cols);
      slice.forEach((row, idx) => {
        const col = idx % cols;
        const r = Math.floor(idx / cols);
        const x = (col / Math.max(1, cols - 1) - 0.5) * 5.2;
        const z = (r / Math.max(1, rows - 1) - 0.5) * 1.9;
        out.push({
          id: `mk-${row.make}`,
          x,
          z,
          width: 0.72,
          depth: 0.58,
          height: Math.max(0.1, (row.median_price / maxVal) * maxHeight),
          isMedianOrPrimary: idx < 3,
          label: row.make,
          sublabel: "Median price",
          valueUsd: row.median_price,
          count: row.count,
        });
      });
    }

    return out;
  }, [data, view, makeMode, isRussia]);

  const activeCell =
    hoveredIdx !== null && hoveredIdx < cells.length
      ? cells[hoveredIdx]
      : cells.find((c) => c.isMedianOrPrimary) ?? cells[0];

  return (
    <section className="mt-8 rounded-[2px] border-2 border-frame bg-surface p-4 sm:p-5">
      <div className="flex flex-col gap-3 border-b border-hairline pb-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="sticker-label">3D Architectural Market Matrix · InstancedMesh</div>
          <h2 className="font-display mt-0.5 text-lg font-extrabold text-ink sm:text-xl">
            {view === "age"
              ? "Vehicle age × price quartiles (P25 / Median / P75)"
              : view === "mileage"
                ? "Mileage band × price quartiles (P25 / Median / P75)"
                : "Top makes median advertised price cohort"}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-[2px] border border-hairline bg-subtle p-0.5 text-[11px]">
            {(
              [
                { id: "age", label: "Age × Price" },
                { id: "mileage", label: isRussia ? "Kilometers × Price" : "Mileage × Price" },
                { id: "makes", label: "Top Makes" },
              ] as const
            ).map((tab) => {
              const active = view === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setHoveredIdx(null);
                    setView(tab.id);
                  }}
                  className={`relative min-h-8 rounded-[2px] px-2.5 font-mono-spec font-semibold transition-colors ${
                    active ? "text-canvas" : "text-ink-muted hover:text-ink"
                  }`}
                >
                  {active && (
                    <m.span
                      layoutId="insights-3d-view"
                      transition={
                        reduced
                          ? { duration: 0 }
                          : { type: "spring", stiffness: 420, damping: 34 }
                      }
                      className="absolute inset-0 rounded-[2px] bg-ink"
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </div>

          {view === "makes" && (
            <div className="inline-flex rounded-[2px] border border-hairline bg-subtle p-0.5 text-[10px]">
              {(
                [
                  { id: "min_500_listings", label: "500+" },
                  { id: "all", label: "All" },
                  { id: "most_common", label: "Volume" },
                ] as const
              ).map((mTab) => (
                <button
                  key={mTab.id}
                  type="button"
                  onClick={() => {
                    setHoveredIdx(null);
                    onMakeModeChange(mTab.id);
                  }}
                  className={`min-h-8 rounded-[2px] px-2 font-mono-spec font-semibold transition-colors ${
                    makeMode === mTab.id
                      ? "bg-accent text-accent-ink"
                      : "text-ink-muted hover:text-ink"
                  }`}
                >
                  {mTab.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <StudioCanvas
        className="mt-2 h-[250px] w-full sm:h-[290px]"
        cameraPosition={[0.6, 3.85, 8.35]}
        fov={33}
        frameloop="demand"
        ariaLabel="Interactive 3D market price matrix from cleaned Cars.com dataset"
        fallback={
          <div className="flex h-full items-center justify-center rounded-[2px] border border-dashed border-hairline bg-subtle/40 font-mono-spec text-xs text-ink-muted">
            Interactive 3D market matrix available with WebGL enabled (2D charts below).
          </div>
        }
      >
        {({ pointerRef }) => (
          <InstancedLandscape
            cells={cells}
            pointerRef={pointerRef}
            hoveredIdx={hoveredIdx}
            onHover={setHoveredIdx}
          />
        )}
      </StudioCanvas>

      {/* Real-time cohort telemetry readout */}
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-hairline pt-2.5 font-mono-spec text-[11px]">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-ink">
          <span className="inline-block h-2.5 w-2.5 rounded-[1px] bg-accent" aria-hidden="true" />
          <strong>{activeCell?.label ?? "—"}</strong>
          <span className="text-ink-muted">{activeCell?.sublabel ?? ""}</span>
          <span className="font-semibold text-accent-text">
            {activeCell ? formatMoney(activeCell.valueUsd, market) : "—"}
          </span>
          <span className="text-ink-muted">
            ({activeCell ? `${formatNumber(activeCell.count)} listings` : "—"})
          </span>
        </div>
        <span className="text-[10px] uppercase tracking-[0.05em] text-ink-muted">
          Demand-rendered · Hover bars to inspect · {isRussia ? "Siberian cobalt" : "Road-sign green"} = median/leader
        </span>
      </div>
    </section>
  );
}
