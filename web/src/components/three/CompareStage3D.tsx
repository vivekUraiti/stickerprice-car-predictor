"use client";

import * as React from "react";
import { useEffect, useState } from "react";
import { useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { m, useReducedMotion } from "motion/react";
import { formatMoney } from "@/lib/format";
import { useCarPhoto } from "@/lib/carPhotoClient";
import type { MarketId } from "@/lib/types";
import { CarBlueprint2D } from "@/components/sticker/CarBlueprint2D";
import { CarPhotoFrame } from "@/components/sticker/CarPhotoFrame";
import { ARCHETYPE_SPECS, resolveCarArchetype } from "@/components/three/archetypes";
import { ProceduralCar3D } from "@/components/three/ProceduralCar3D";
import { StudioCanvas } from "@/components/three/StudioCanvas";
import { useThreeTheme } from "@/components/three/theme";

type CompareGlobalMode = "blueprint2d" | "photo" | "studio";

export interface CompareStageBay {
  id: string;
  make: string;
  model: string;
  year: number;
  mileageMilesEquiv: number;
  bodyType?: string | null;
  drive?: string | null;
  steering?: string | null;
  price: number | null;
  loading: boolean;
}

interface CompareStage3DProps {
  market: MarketId;
  bays: CompareStageBay[];
  lowestPrice: number | null;
}

const GLOBAL_MODES: Array<{ id: CompareGlobalMode; label: string }> = [
  { id: "blueprint2d", label: "2D Blueprints" },
  { id: "photo", label: "Real Photos" },
  { id: "studio", label: "3D Showroom" },
];

function AdaptiveCamera({ count }: { count: number }) {
  const { camera, size } = useThree();
  useEffect(() => {
    const isNarrow = size.width < 640;
    const isMedium = size.width < 1024;
    if (count >= 3) {
      camera.position.set(
        isNarrow ? 0 : 0.4,
        isNarrow ? 3.5 : 3.2,
        isNarrow ? 15.2 : isMedium ? 12.2 : 10.6
      );
    } else if (count === 2) {
      camera.position.set(
        isNarrow ? 0.5 : 0.6,
        isNarrow ? 4.1 : 3.2,
        isNarrow ? 12.8 : isMedium ? 10.2 : 9.0
      );
    } else {
      camera.position.set(4.5, 2.2, 5.2);
    }
    camera.lookAt(0, 0.65, 0);
    camera.updateProjectionMatrix();
  }, [camera, size.width, count]);
  return null;
}

function StudioLights() {
  const theme = useThreeTheme();
  return (
    <>
      <ambientLight intensity={theme.ambientIntensity} />
      <directionalLight position={[6, 9, 7]} intensity={theme.keyIntensity} />
      <directionalLight position={[-7, 4, -5]} intensity={theme.fillIntensity} />
      <directionalLight position={[0, 4, -7]} intensity={theme.rimIntensity} />
    </>
  );
}

function CompareBayPhoto({
  bay,
  letter,
  isLowest,
  onFallback,
}: {
  bay: CompareStageBay;
  letter: string;
  isLowest: boolean;
  onFallback: () => void;
}) {
  const { data: photoData, loading: photoLoading } = useCarPhoto(
    { make: bay.make, model: bay.model, year: bay.year },
    true
  );

  return (
    <CarPhotoFrame
      make={bay.make}
      model={bay.model}
      year={bay.year}
      photo={photoData}
      loading={photoLoading}
      compact
      highlightBorder={isLowest}
      bayLabel={`BAY ${letter}${isLowest ? " · LOWEST" : ""}`}
      className="h-[210px] w-full sm:h-[245px]"
      onSwitchTo3D={onFallback}
    />
  );
}

export function CompareStage3D({ market, bays, lowestPrice }: CompareStage3DProps) {
  const reduced = useReducedMotion();
  const [mode, setMode] = useState<CompareGlobalMode>("blueprint2d");

  const count = bays.length;
  const baySpacing = count === 3 ? 3.7 : 4.55;
  const carScale = count === 3 ? 0.68 : 0.78;
  const getOffsetX = (idx: number) =>
    count === 1 ? 0 : (idx - (count - 1) / 2) * baySpacing;

  return (
    <div className="mt-6 rounded-[2px] border border-frame bg-surface p-3 sm:p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-col gap-0.5 font-mono-spec text-[10px] uppercase tracking-[0.06em] text-ink-muted">
          <span className="font-semibold text-ink">
            {market === "ru"
              ? "ПТС Multi-Bay Comparison · RUB (₽) · Kilometers"
              : "Monroney Multi-Bay Comparison · USD ($) · Miles"}
          </span>
          <span>
            Lowest quote highlighted in {market === "ru" ? "Siberian cobalt" : "road-sign green"}
          </span>
        </div>

        <div
          role="radiogroup"
          aria-label="Compare showroom view mode"
          className="inline-flex rounded-[2px] border border-hairline bg-subtle p-0.5"
        >
          {GLOBAL_MODES.map((mItem) => {
            const active = mode === mItem.id;
            return (
              <button
                key={mItem.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setMode(mItem.id)}
                className={`relative min-h-8 rounded-[2px] px-2.5 font-mono-spec text-[10px] font-semibold uppercase tracking-[0.04em] transition-colors sm:px-3 ${
                  active ? "text-canvas" : "text-ink-muted hover:text-ink"
                }`}
              >
                {active && (
                  <m.span
                    layoutId={`compare-stage-mode-${market}`}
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
      </div>

      {mode === "blueprint2d" ? (
        <div
          className={`grid grid-cols-1 gap-3 ${
            count === 3 ? "sm:grid-cols-3" : count === 2 ? "sm:grid-cols-2" : ""
          }`}
        >
          {bays.map((bay, idx) => {
            const letter = String.fromCharCode(65 + idx);
            const isLowest =
              bays.length > 1 && lowestPrice !== null && bay.price === lowestPrice;
            return (
              <div
                key={bay.id}
                className={`rounded-[2px] ${
                  isLowest ? "ring-2 ring-accent" : ""
                }`}
              >
                <CarBlueprint2D
                  make={bay.make}
                  model={bay.model}
                  bodyType={bay.bodyType}
                  year={bay.year}
                  drive={bay.drive}
                  steering={bay.steering}
                  market={market}
                  className="min-h-[175px]"
                />
                <div className="flex items-center justify-between border-x border-b border-hairline bg-subtle/60 px-3 py-1.5 font-mono-spec text-[10px] uppercase">
                  <span>
                    <strong>BAY {letter}</strong> · {bay.year} {bay.model}
                  </span>
                  <span className="font-bold text-ink">
                    {bay.loading
                      ? "…"
                      : bay.price !== null
                        ? `${formatMoney(bay.price, market)}${isLowest ? " ★" : ""}`
                        : "—"}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      ) : mode === "photo" ? (
        <div
          className={`grid grid-cols-1 gap-3 ${
            count === 3 ? "sm:grid-cols-3" : count === 2 ? "sm:grid-cols-2" : ""
          }`}
        >
          {bays.map((bay, idx) => {
            const letter = String.fromCharCode(65 + idx);
            const isLowest =
              bays.length > 1 && lowestPrice !== null && bay.price === lowestPrice;
            return (
              <CompareBayPhoto
                key={bay.id}
                bay={bay}
                letter={letter}
                isLowest={isLowest}
                onFallback={() => setMode("blueprint2d")}
              />
            );
          })}
        </div>
      ) : (
        <StudioCanvas
          className="h-[220px] w-full sm:h-[280px]"
          cameraPosition={[0.4, 2.7, 8.4]}
          fov={35}
          frameloop="always"
          ariaLabel="Side-by-side 3D vehicle comparison bays"
        >
          {({ pointerRef, isTouch }) => (
            <>
              <AdaptiveCamera count={count} />
              <StudioLights />
              {bays.map((bay, idx) => {
                const archetype = resolveCarArchetype(
                  bay.make,
                  bay.model,
                  bay.bodyType,
                  true
                );
                const isLowest =
                  bays.length > 1 && lowestPrice !== null && bay.price === lowestPrice;
                return (
                  <ProceduralCar3D
                    key={bay.id}
                    archetype={archetype}
                    mode="studio"
                    mileageMiles={bay.mileageMilesEquiv || 45000}
                    year={bay.year || 2021}
                    scanTriggerKey={`${bay.id}-${bay.price ?? 0}`}
                    pointerRef={pointerRef}
                    position={[getOffsetX(idx), 0, 0]}
                    scale={carScale}
                    highlightFloor={isLowest}
                    interactiveTilt
                    showGrid
                  />
                );
              })}
              {!isTouch && (
                <OrbitControls
                  enableZoom={false}
                  enablePan={false}
                  enableDamping
                  dampingFactor={0.08}
                  minPolarAngle={Math.PI * 0.24}
                  maxPolarAngle={Math.PI * 0.45}
                  target={[0, 0.6, 0]}
                />
              )}
            </>
          )}
        </StudioCanvas>
      )}

      {mode !== "blueprint2d" && (
        <div
          className={`mt-2 grid grid-cols-1 gap-2 border-t border-hairline pt-2.5 ${
            count === 3 ? "sm:grid-cols-3" : count === 2 ? "sm:grid-cols-2" : ""
          }`}
        >
          {bays.map((bay, idx) => {
            const letter = String.fromCharCode(65 + idx);
            const archetype = resolveCarArchetype(bay.make, bay.model, bay.bodyType, true);
            const spec = ARCHETYPE_SPECS[archetype];
            const isLowest =
              bays.length > 1 && lowestPrice !== null && bay.price === lowestPrice;
            return (
              <div
                key={`legend-${bay.id}`}
                className={`flex items-center justify-between gap-2 rounded-[2px] border px-2.5 py-1.5 font-mono-spec text-[10px] uppercase tracking-[0.04em] ${
                  isLowest
                    ? "border-accent bg-accent/10 text-ink"
                    : "border-hairline bg-subtle/60 text-ink-muted"
                }`}
              >
                <span className="truncate">
                  <strong className="text-ink">BAY {letter}</strong> · {bay.year}{" "}
                  {bay.model} [{spec.shortLabel}]
                </span>
                <span className="shrink-0 font-semibold text-ink">
                  {bay.loading
                    ? "…"
                    : bay.price !== null
                      ? `${formatMoney(bay.price, market)}${isLowest ? " ★" : ""}`
                      : "—"}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
