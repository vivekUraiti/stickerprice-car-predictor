"use client";

import * as React from "react";
import { useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { Edges, OrbitControls } from "@react-three/drei";
import { m, useReducedMotion } from "motion/react";
import * as THREE from "three";
import { formatNumber, formatUsd } from "@/lib/format";
import { useCarPhoto } from "@/lib/carPhotoClient";
import type { CurveResponse, PredictRequest } from "@/lib/types";
import { CarPhotoFrame } from "@/components/sticker/CarPhotoFrame";
import { ARCHETYPE_SPECS, resolveCarArchetype } from "@/components/three/archetypes";
import { ProceduralCar3D, type CarVisualMode } from "@/components/three/ProceduralCar3D";
import { StudioCanvas } from "@/components/three/StudioCanvas";
import { useThreeTheme } from "@/components/three/theme";

type WhatIfStageMode = CarVisualMode | "photo";

interface WhatIfStage3DProps {
  vehicle: PredictRequest;
  curve: CurveResponse | null;
  vary: "mileage" | "year";
  hoveredPoint: { x: number; price: number } | null;
}

const SCRUB_MODES: Array<{ id: WhatIfStageMode; label: string }> = [
  { id: "scan", label: "4D Age Scrub" },
  { id: "studio", label: "3D Studio" },
  { id: "xray", label: "Blueprint" },
  { id: "photo", label: "Real Photo" },
];

function PriceElevationRail({
  curve,
  activeX,
  activePrice,
}: {
  curve: CurveResponse | null;
  activeX: number;
  activePrice: number | null;
}) {
  const theme = useThreeTheme();
  const beaconRef = useRef<THREE.Group>(null);
  const beaconBarRef = useRef<THREE.Mesh>(null);
  const railSpan = 4.2;

  const normalized = useMemo(() => {
    const pts = curve?.points ?? [];
    if (pts.length < 2) {
      return { posts: [] as Array<{ x: number; h: number }>, minX: 0, maxX: 1, minP: 0, maxP: 1 };
    }
    const minX = pts[0].x;
    const maxX = pts[pts.length - 1].x;
    const prices = pts.map((p) => p.estimated_price_usd);
    const minP = Math.min(...prices);
    const maxP = Math.max(...prices);
    const rangeX = Math.max(maxX - minX, 1);
    const rangeP = Math.max(maxP - minP, 1);

    const posts = pts.map((p) => ({
      x: ((p.x - minX) / rangeX - 0.5) * railSpan,
      h: 0.14 + ((p.estimated_price_usd - minP) / rangeP) * 0.72,
    }));
    return { posts, minX, maxX, minP, maxP };
  }, [curve]);

  const targetNormX =
    normalized.maxX > normalized.minX
      ? THREE.MathUtils.clamp((activeX - normalized.minX) / (normalized.maxX - normalized.minX), 0, 1)
      : 0.5;
  const targetPosX = (targetNormX - 0.5) * railSpan;

  const targetHeight =
    activePrice !== null && normalized.maxP > normalized.minP
      ? 0.16 +
        THREE.MathUtils.clamp(
          (activePrice - normalized.minP) / (normalized.maxP - normalized.minP),
          0,
          1
        ) *
          0.74
      : 0.42;

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    if (beaconRef.current) {
      beaconRef.current.position.x = THREE.MathUtils.damp(
        beaconRef.current.position.x,
        targetPosX,
        10,
        dt
      );
    }
    if (beaconBarRef.current) {
      beaconBarRef.current.scale.y = THREE.MathUtils.damp(
        beaconBarRef.current.scale.y,
        targetHeight,
        10,
        dt
      );
      beaconBarRef.current.position.y = beaconBarRef.current.scale.y / 2 + 0.01;
    }
  });

  if (normalized.posts.length === 0) return null;

  return (
    <group position={[0, 0, 1.62]}>
      {/* Base measurement rail */}
      <mesh position={[0, 0.012, 0]}>
        <boxGeometry args={[railSpan + 0.2, 0.018, 0.04]} />
        <meshBasicMaterial color={theme.edgeInk} transparent opacity={0.65} />
      </mesh>

      {/* Curve tick posts representing real /curve predicted points */}
      {normalized.posts.map((post, idx) => (
        <mesh key={idx} position={[post.x, post.h / 2 + 0.01, 0]}>
          <boxGeometry args={[0.045, post.h, 0.045]} />
          <meshStandardMaterial color={theme.claySecondary} roughness={0.65} />
          <Edges threshold={25} color={theme.edgeMuted} />
        </mesh>
      ))}

      {/* Active gliding forest-green caliper beacon + amber cap */}
      <group ref={beaconRef} position={[targetPosX, 0, 0]}>
        <mesh ref={beaconBarRef} position={[0, targetHeight / 2 + 0.01, 0]}>
          <boxGeometry args={[0.09, 1, 0.09]} />
          <meshStandardMaterial color={theme.accent} roughness={0.35} />
          <Edges threshold={25} color={theme.edgeInk} />
        </mesh>
        <mesh position={[0, 0.025, 0]}>
          <boxGeometry args={[0.16, 0.03, 0.16]} />
          <meshBasicMaterial color={theme.signal} />
        </mesh>
      </group>
    </group>
  );
}

function StudioLights() {
  const theme = useThreeTheme();
  return (
    <>
      <ambientLight intensity={theme.ambientIntensity} />
      <directionalLight position={[5, 7, 6]} intensity={theme.keyIntensity} />
      <directionalLight position={[-6, 4, -4]} intensity={theme.fillIntensity} />
      <directionalLight position={[0, 3, -6]} intensity={theme.rimIntensity} />
    </>
  );
}

export function WhatIfStage3D({ vehicle, curve, vary, hoveredPoint }: WhatIfStage3DProps) {
  const reduced = useReducedMotion();
  const [mode, setMode] = useState<WhatIfStageMode>("scan");

  const archetype = resolveCarArchetype(vehicle, false);
  const spec = ARCHETYPE_SPECS[archetype];

  const activeMileage =
    hoveredPoint && vary === "mileage" ? hoveredPoint.x : vehicle.mileage_miles;
  const activeYear =
    hoveredPoint && vary === "year" ? hoveredPoint.x : vehicle.year;
  const activePrice = hoveredPoint?.price ?? curve?.base_price_usd ?? null;
  const activeX = vary === "mileage" ? activeMileage : activeYear;

  const isPhoto = mode === "photo";
  const { data: photoData, loading: photoLoading } = useCarPhoto(
    { make: vehicle.make, model: vehicle.model, year: activeYear },
    isPhoto
  );

  // Map vehicle year (1995–2026) into clay↔wireframe scan ratio when in 4D Age Scrub mode
  const ageRatio = THREE.MathUtils.clamp((activeYear - 1995) / (2026 - 1995), 0.12, 0.96);
  const scanRatioOverride = mode === "scan" ? ageRatio : null;

  const stageHeightClass = "h-[225px] w-full sm:h-[260px]";

  return (
    <div className="mt-6 rounded-[2px] border border-frame bg-surface p-3 sm:p-4">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 font-mono-spec text-[11px] uppercase tracking-[0.06em] text-ink-muted">
          <span className="font-semibold text-ink">4D Depreciation Stage</span>
          <span className="text-hairline">|</span>
          <span>{spec.label}</span>
        </div>
        <div className="font-mono-spec text-xs font-semibold text-ink">
          {activeYear} · {formatNumber(activeMileage)} mi
          {activePrice !== null ? (
            <span className="ml-2 text-accent-text">{formatUsd(activePrice)}</span>
          ) : null}
        </div>
      </div>

      {isPhoto ? (
        <CarPhotoFrame
          make={vehicle.make}
          model={vehicle.model}
          year={activeYear}
          photo={photoData}
          loading={photoLoading}
          className={stageHeightClass}
          onSwitchTo3D={() => setMode("studio")}
        />
      ) : (
        <StudioCanvas
          className={stageHeightClass}
          cameraPosition={[4.8, 2.35, 5.4]}
          fov={33}
          frameloop="always"
          ariaLabel={`4D depreciation elevation stage for ${activeYear} ${vehicle.make} ${vehicle.model}`}
          fallback={
            <div className="flex h-full items-center justify-center rounded-[2px] border border-dashed border-hairline bg-subtle/50 px-4 text-center font-mono-spec text-xs text-ink-muted">
              {activeYear} {vehicle.make} {vehicle.model} · {formatNumber(activeMileage)} mi
              {activePrice !== null ? ` · ${formatUsd(activePrice)}` : ""}
            </div>
          }
        >
          {({ pointerRef, isTouch }) => (
            <>
              <StudioLights />
              <ProceduralCar3D
                archetype={archetype}
                mode={mode}
                mileageMiles={activeMileage}
                year={activeYear}
                scanRatioOverride={scanRatioOverride}
                pointerRef={pointerRef}
                interactiveTilt
                showGrid
              />
              <PriceElevationRail
                curve={curve}
                activeX={activeX}
                activePrice={activePrice}
              />
              {!isTouch && (
                <OrbitControls
                  enableZoom={false}
                  enablePan={false}
                  enableDamping
                  dampingFactor={0.08}
                  minPolarAngle={Math.PI * 0.24}
                  maxPolarAngle={Math.PI * 0.46}
                  target={[0, 0.65, 0.25]}
                />
              )}
            </>
          )}
        </StudioCanvas>
      )}

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-hairline pt-2.5">
        <div
          role="radiogroup"
          aria-label="What-If stage mode"
          className="inline-flex flex-wrap rounded-[2px] border border-hairline bg-subtle p-0.5"
        >
          {SCRUB_MODES.map((mItem) => {
            const active = mode === mItem.id;
            return (
              <button
                key={mItem.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setMode(mItem.id)}
                className={`relative min-h-8 rounded-[2px] px-2.5 font-mono-spec text-[10px] font-semibold uppercase tracking-[0.04em] transition-colors ${
                  active ? "text-canvas" : "text-ink-muted hover:text-ink"
                }`}
              >
                {active && (
                  <m.span
                    layoutId="whatif-stage-mode"
                    transition={
                      reduced
                        ? { duration: 0 }
                        : { type: "spring", stiffness: 420, damping: 34 }
                    }
                    className="absolute inset-0 rounded-[2px] bg-ink"
                  />
                )}
                <span className="relative z-10">{mItem.label}</span>
              </button>
            );
          })}
        </div>
        <span className="font-mono-spec text-[10px] text-ink-muted">
          Drag sliders or hover the curve below to scrub wheels &amp; price rail
        </span>
      </div>
    </div>
  );
}
