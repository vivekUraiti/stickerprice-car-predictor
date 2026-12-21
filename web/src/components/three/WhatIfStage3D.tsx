"use client";

import * as React from "react";
import { useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { Edges, OrbitControls } from "@react-three/drei";
import { m, useReducedMotion } from "motion/react";
import * as THREE from "three";
import { formatDistance, formatMoney } from "@/lib/format";
import { useCarPhoto } from "@/lib/carPhotoClient";
import type { MarketId } from "@/lib/types";
import { CarBlueprint2D } from "@/components/sticker/CarBlueprint2D";
import { CarPhotoFrame } from "@/components/sticker/CarPhotoFrame";
import { ARCHETYPE_SPECS, resolveCarArchetype } from "@/components/three/archetypes";
import { ProceduralCar3D, type CarVisualMode } from "@/components/three/ProceduralCar3D";
import { StudioCanvas } from "@/components/three/StudioCanvas";
import { useThreeTheme } from "@/components/three/theme";

type WhatIfStageMode = "blueprint2d" | CarVisualMode | "photo";

export interface NormalizedCurveStagePoint {
  x: number;
  price: number;
}

interface WhatIfStage3DProps {
  market: MarketId;
  make: string;
  model: string;
  year: number;
  distance: number;
  bodyType?: string | null;
  drive?: string | null;
  steering?: string | null;
  points: NormalizedCurveStagePoint[];
  basePrice: number | null;
  vary: "distance" | "year";
  hoveredPoint: { x: number; price: number } | null;
}

const SCRUB_MODES: Array<{ id: WhatIfStageMode; label: string }> = [
  { id: "blueprint2d", label: "2D Blueprint" },
  { id: "photo", label: "Real Photo" },
  { id: "scan", label: "3D Age Scrub" },
  { id: "studio", label: "3D Studio" },
];

function PriceElevationRail({
  points,
  activeX,
  activePrice,
}: {
  points: NormalizedCurveStagePoint[];
  activeX: number;
  activePrice: number | null;
}) {
  const theme = useThreeTheme();
  const beaconRef = useRef<THREE.Group>(null);
  const beaconBarRef = useRef<THREE.Mesh>(null);
  const railSpan = 4.2;

  const normalized = useMemo(() => {
    if (points.length < 2) {
      return { posts: [] as Array<{ x: number; h: number }>, minX: 0, maxX: 1, minP: 0, maxP: 1 };
    }
    const minX = points[0].x;
    const maxX = points[points.length - 1].x;
    const prices = points.map((p) => p.price);
    const minP = Math.min(...prices);
    const maxP = Math.max(...prices);
    const rangeX = Math.max(maxX - minX, 1);
    const rangeP = Math.max(maxP - minP, 1);

    const posts = points.map((p) => ({
      x: ((p.x - minX) / rangeX - 0.5) * railSpan,
      h: 0.14 + ((p.price - minP) / rangeP) * 0.72,
    }));
    return { posts, minX, maxX, minP, maxP };
  }, [points]);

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
      <mesh position={[0, 0.012, 0]}>
        <boxGeometry args={[railSpan + 0.2, 0.018, 0.04]} />
        <meshBasicMaterial color={theme.edgeInk} transparent opacity={0.65} />
      </mesh>
      {normalized.posts.map((post, idx) => (
        <mesh key={idx} position={[post.x, post.h / 2 + 0.01, 0]}>
          <boxGeometry args={[0.045, post.h, 0.045]} />
          <meshStandardMaterial color={theme.claySecondary} roughness={0.65} />
          <Edges threshold={25} color={theme.edgeMuted} />
        </mesh>
      ))}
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

export function WhatIfStage3D({
  market,
  make,
  model,
  year,
  distance,
  bodyType,
  drive,
  steering,
  points,
  basePrice,
  vary,
  hoveredPoint,
}: WhatIfStage3DProps) {
  const reduced = useReducedMotion();
  const [mode, setMode] = useState<WhatIfStageMode>("blueprint2d");

  const archetype = resolveCarArchetype(make, model, bodyType, true);
  const spec = ARCHETYPE_SPECS[archetype];

  const activeDistance = hoveredPoint && vary === "distance" ? hoveredPoint.x : distance;
  const activeYear = hoveredPoint && vary === "year" ? hoveredPoint.x : year;
  const activePrice = hoveredPoint?.price ?? basePrice;
  const activeX = vary === "distance" ? activeDistance : activeYear;

  const isPhoto = mode === "photo";
  const is2D = mode === "blueprint2d";
  const { data: photoData, loading: photoLoading } = useCarPhoto(
    { make, model, year: activeYear },
    isPhoto
  );

  const maxYear = market === "ru" ? 2025 : 2026;
  const ageRatio = THREE.MathUtils.clamp((activeYear - 1990) / (maxYear - 1990), 0.12, 0.96);
  const scanRatioOverride = mode === "scan" ? ageRatio : null;

  const stageHeightClass = "h-[215px] w-full sm:h-[250px]";
  const milesEquivalent =
    market === "ru" ? Math.round(activeDistance * 0.621371) : activeDistance;

  return (
    <div className="mt-6 rounded-[2px] border border-frame bg-surface p-3 sm:p-4">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 font-mono-spec text-[11px] uppercase tracking-[0.06em] text-ink-muted">
          <span className="font-semibold text-ink">
            {market === "ru" ? "ПТС Depreciation Stage" : "Monroney Depreciation Stage"}
          </span>
          <span className="text-hairline">|</span>
          <span>{spec.shortLabel}</span>
        </div>
        <div className="font-mono-spec text-xs font-semibold text-ink">
          {activeYear} · {formatDistance(activeDistance, market)}
          {activePrice !== null ? (
            <span className="ml-2 text-accent-text">{formatMoney(activePrice, market)}</span>
          ) : null}
        </div>
      </div>

      {is2D ? (
        <CarBlueprint2D
          make={make}
          model={model}
          bodyType={bodyType}
          year={activeYear}
          drive={drive}
          steering={steering}
          market={market}
          className="flex min-h-[205px] items-center justify-center sm:min-h-[240px]"
        />
      ) : isPhoto ? (
        <CarPhotoFrame
          make={make}
          model={model}
          year={activeYear}
          photo={photoData}
          loading={photoLoading}
          className={stageHeightClass}
          onSwitchTo3D={() => setMode("blueprint2d")}
        />
      ) : (
        <StudioCanvas
          className={stageHeightClass}
          cameraPosition={[4.8, 2.35, 5.4]}
          fov={33}
          frameloop="always"
          ariaLabel={`Depreciation elevation stage for ${activeYear} ${make} ${model}`}
          fallback={
            <CarBlueprint2D
              make={make}
              model={model}
              bodyType={bodyType}
              year={activeYear}
              market={market}
            />
          }
        >
          {({ pointerRef, isTouch }) => (
            <>
              <StudioLights />
              <ProceduralCar3D
                archetype={archetype}
                mode={mode === "scan" ? "scan" : "studio"}
                mileageMiles={milesEquivalent}
                year={activeYear}
                scanRatioOverride={scanRatioOverride}
                pointerRef={pointerRef}
                interactiveTilt
                showGrid
              />
              <PriceElevationRail
                points={points}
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
                    layoutId={`whatif-stage-mode-${market}`}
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
          Drag sliders or hover the curve below to inspect sensitivity
        </span>
      </div>
    </div>
  );
}
