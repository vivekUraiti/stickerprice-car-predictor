"use client";

import * as React from "react";
import { useEffect, useState } from "react";
import { useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { m, useReducedMotion } from "motion/react";
import { formatUsd } from "@/lib/format";
import { useCarPhoto } from "@/lib/carPhotoClient";
import type { PredictRequest, PredictResponse } from "@/lib/types";
import { CarPhotoFrame } from "@/components/sticker/CarPhotoFrame";
import { ARCHETYPE_SPECS, resolveCarArchetype } from "@/components/three/archetypes";
import { ProceduralCar3D, type CarVisualMode } from "@/components/three/ProceduralCar3D";
import { StudioCanvas } from "@/components/three/StudioCanvas";
import { useThreeTheme } from "@/components/three/theme";

type CompareGlobalMode = "studio" | "xray" | "photo";
type CompareSlotMode = "3d" | "photo";

export interface CompareStageSlot {
  id: string;
  vehicle: PredictRequest;
  result: PredictResponse | null;
  loading: boolean;
}

interface CompareStage3DProps {
  slots: CompareStageSlot[];
  lowestPrice: number | null;
}

const GLOBAL_MODES: Array<{ id: CompareGlobalMode; label: string }> = [
  { id: "studio", label: "3D Studio" },
  { id: "xray", label: "Blueprint" },
  { id: "photo", label: "Real Photo" },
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
  slot,
  letter,
  isLowest,
  onSwitchTo3D,
}: {
  slot: CompareStageSlot;
  letter: string;
  isLowest: boolean;
  onSwitchTo3D: () => void;
}) {
  const { data: photoData, loading: photoLoading } = useCarPhoto(
    {
      make: slot.vehicle.make,
      model: slot.vehicle.model,
      year: slot.vehicle.year,
    },
    true
  );

  return (
    <CarPhotoFrame
      make={slot.vehicle.make}
      model={slot.vehicle.model}
      year={slot.vehicle.year}
      photo={photoData}
      loading={photoLoading}
      compact
      highlightBorder={isLowest}
      bayLabel={`BAY ${letter}${isLowest ? " · LOWEST" : ""}`}
      className="h-[220px] w-full sm:h-[260px]"
      onSwitchTo3D={onSwitchTo3D}
    />
  );
}

function CompareBay3D({
  slot,
  letter,
  visualMode,
  isLowest,
}: {
  slot: CompareStageSlot;
  letter: string;
  visualMode: CarVisualMode;
  isLowest: boolean;
}) {
  const archetype = resolveCarArchetype(slot.vehicle, false);
  const spec = ARCHETYPE_SPECS[archetype];

  return (
    <div
      className={`relative h-[220px] w-full overflow-hidden rounded-[2px] border bg-subtle/40 sm:h-[260px] ${
        isLowest ? "border-accent ring-1 ring-accent/40" : "border-hairline"
      }`}
    >
      <span className="font-mono-spec absolute left-2.5 top-2.5 z-20 rounded-[2px] border border-frame/30 bg-surface/90 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.08em] text-ink backdrop-blur-sm">
        BAY {letter} · {spec.shortLabel}
        {isLowest ? " ★" : ""}
      </span>
      <StudioCanvas
        className="h-full w-full"
        cameraPosition={[4.6, 2.2, 5.1]}
        fov={34}
        frameloop="always"
        ariaLabel={`3D bay ${letter} ${spec.shortLabel} for ${slot.vehicle.year} ${slot.vehicle.make} ${slot.vehicle.model}`}
      >
        {({ pointerRef, isTouch }) => (
          <>
            <StudioLights />
            <ProceduralCar3D
              archetype={archetype}
              mode={visualMode}
              mileageMiles={slot.vehicle.mileage_miles || 45000}
              year={slot.vehicle.year || 2021}
              scanTriggerKey={
                slot.result
                  ? `${slot.result.label}-${slot.result.estimated_price_exact}`
                  : `${slot.vehicle.make}-${slot.vehicle.model}`
              }
              pointerRef={pointerRef}
              highlightFloor={isLowest}
              interactiveTilt
              showGrid
            />
            {!isTouch && (
              <OrbitControls
                enableZoom={false}
                enablePan={false}
                enableDamping
                dampingFactor={0.08}
                minPolarAngle={Math.PI * 0.24}
                maxPolarAngle={Math.PI * 0.46}
                target={[0, 0.65, 0]}
              />
            )}
          </>
        )}
      </StudioCanvas>
    </div>
  );
}

export function CompareStage3D({ slots, lowestPrice }: CompareStage3DProps) {
  const reduced = useReducedMotion();
  const [globalVisualMode, setGlobalVisualMode] = useState<"studio" | "xray">("studio");
  const [slotModes, setSlotModes] = useState<Record<string, CompareSlotMode>>({});

  const count = slots.length;
  const baySpacing = count === 3 ? 3.7 : 4.55;
  const carScale = count === 3 ? 0.68 : 0.78;

  const getSlotMode = (id: string): CompareSlotMode => slotModes[id] ?? "3d";

  const photoCount = slots.filter((s) => getSlotMode(s.id) === "photo").length;
  const anyPhoto = photoCount > 0;
  const activeGlobalMode: CompareGlobalMode =
    photoCount === count && count > 0 ? "photo" : globalVisualMode;

  const handleGlobalMode = (next: CompareGlobalMode) => {
    if (next === "photo") {
      const updated: Record<string, CompareSlotMode> = {};
      slots.forEach((s) => {
        updated[s.id] = "photo";
      });
      setSlotModes(updated);
    } else {
      setGlobalVisualMode(next);
      setSlotModes({});
    }
  };

  const toggleSlotMode = (id: string, next: CompareSlotMode) => {
    setSlotModes((prev) => ({ ...prev, [id]: next }));
  };

  const getOffsetX = (idx: number) => {
    if (count === 1) return 0;
    return (idx - (count - 1) / 2) * baySpacing;
  };

  return (
    <div className="mt-6 rounded-[2px] border border-frame bg-surface p-3 sm:p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-col gap-0.5 font-mono-spec text-[10px] uppercase tracking-[0.06em] text-ink-muted">
          <span className="font-semibold text-ink">
            {anyPhoto
              ? "Multi-Bay Comparison · Real Photo & 3D Hybrid"
              : "Twin/Multi-Bay 3D Showroom · Single Shared WebGL Context"}
          </span>
          <span>Lowest estimate highlighted in forest green</span>
        </div>

        <div
          role="radiogroup"
          aria-label="Compare showroom view mode"
          className="inline-flex rounded-[2px] border border-hairline bg-subtle p-0.5"
        >
          {GLOBAL_MODES.map((mItem) => {
            const active = activeGlobalMode === mItem.id;
            return (
              <button
                key={mItem.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => handleGlobalMode(mItem.id)}
                className={`relative min-h-8 rounded-[2px] px-2.5 font-mono-spec text-[10px] font-semibold uppercase tracking-[0.04em] transition-colors sm:px-3 ${
                  active ? "text-canvas" : "text-ink-muted hover:text-ink"
                }`}
              >
                {active && (
                  <m.span
                    layoutId="compare-stage-mode"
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

      {anyPhoto ? (
        <div
          className={`grid grid-cols-1 gap-3 ${
            count === 3 ? "sm:grid-cols-3" : count === 2 ? "sm:grid-cols-2" : ""
          }`}
        >
          {slots.map((slot, idx) => {
            const letter = String.fromCharCode(65 + idx);
            const isLowest =
              slots.length > 1 &&
              lowestPrice !== null &&
              slot.result?.estimated_price_usd === lowestPrice;
            const slotMode = getSlotMode(slot.id);

            return slotMode === "photo" ? (
              <CompareBayPhoto
                key={slot.id}
                slot={slot}
                letter={letter}
                isLowest={isLowest}
                onSwitchTo3D={() => toggleSlotMode(slot.id, "3d")}
              />
            ) : (
              <CompareBay3D
                key={slot.id}
                slot={slot}
                letter={letter}
                visualMode={globalVisualMode}
                isLowest={isLowest}
              />
            );
          })}
        </div>
      ) : (
        <StudioCanvas
          className="h-[220px] w-full sm:h-[290px]"
          cameraPosition={[0.4, 2.7, 8.4]}
          fov={35}
          frameloop="always"
          ariaLabel="Side-by-side 3D vehicle comparison bays"
          fallback={
            <div className="flex h-full items-center justify-center rounded-[2px] border border-dashed border-hairline bg-subtle/50 px-4 text-center font-mono-spec text-xs text-ink-muted">
              Comparing {count} vehicle{count === 1 ? "" : "s"} below
            </div>
          }
        >
          {({ pointerRef, isTouch }) => (
            <>
              <AdaptiveCamera count={count} />
              <StudioLights />
              {slots.map((slot, idx) => {
                const archetype = resolveCarArchetype(slot.vehicle, false);
                const isLowest =
                  slots.length > 1 &&
                  lowestPrice !== null &&
                  slot.result?.estimated_price_usd === lowestPrice;
                const offsetX = getOffsetX(idx);

                return (
                  <ProceduralCar3D
                    key={slot.id}
                    archetype={archetype}
                    mode={globalVisualMode}
                    mileageMiles={slot.vehicle.mileage_miles || 45000}
                    year={slot.vehicle.year || 2021}
                    scanTriggerKey={
                      slot.result
                        ? `${slot.result.label}-${slot.result.estimated_price_exact}`
                        : `${slot.vehicle.make}-${slot.vehicle.model}`
                    }
                    pointerRef={pointerRef}
                    position={[offsetX, 0, 0]}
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

      {/* Bay telemetry legend with independent per-bay 3D / Photo toggle */}
      <div
        className={`mt-2 grid grid-cols-1 gap-2 border-t border-hairline pt-2.5 ${
          count === 3 ? "sm:grid-cols-3" : count === 2 ? "sm:grid-cols-2" : ""
        }`}
      >
        {slots.map((slot, idx) => {
          const letter = String.fromCharCode(65 + idx);
          const archetype = resolveCarArchetype(slot.vehicle, false);
          const spec = ARCHETYPE_SPECS[archetype];
          const isLowest =
            slots.length > 1 &&
            lowestPrice !== null &&
            slot.result?.estimated_price_usd === lowestPrice;
          const slotMode = getSlotMode(slot.id);

          return (
            <div
              key={`bay-${slot.id}`}
              className={`flex items-center justify-between gap-2 rounded-[2px] border px-2.5 py-1.5 font-mono-spec text-[10px] uppercase tracking-[0.04em] ${
                isLowest
                  ? "border-accent bg-accent/10 text-ink"
                  : "border-hairline bg-subtle/60 text-ink-muted"
              }`}
            >
              <span className="truncate">
                <strong className="text-ink">BAY {letter}</strong> · {slot.vehicle.year}{" "}
                {slot.vehicle.model} [{spec.shortLabel}]
              </span>
              <div className="flex shrink-0 items-center gap-2">
                <span className="font-semibold text-ink">
                  {slot.loading
                    ? "…"
                    : slot.result
                      ? `${formatUsd(slot.result.estimated_price_usd)}${isLowest ? " ★" : ""}`
                      : "—"}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    toggleSlotMode(slot.id, slotMode === "photo" ? "3d" : "photo")
                  }
                  aria-label={`Toggle bay ${letter} between 3D and real photo`}
                  className={`rounded-[2px] border px-1.5 py-0.5 text-[9px] font-semibold uppercase transition-colors ${
                    slotMode === "photo"
                      ? "border-ink bg-ink text-canvas"
                      : "border-hairline bg-surface text-ink-muted hover:border-frame hover:text-ink"
                  }`}
                >
                  {slotMode === "photo" ? "Photo" : "3D"}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
