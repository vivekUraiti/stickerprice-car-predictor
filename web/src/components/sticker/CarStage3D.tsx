"use client";

import * as React from "react";
import { useState } from "react";
import { OrbitControls } from "@react-three/drei";
import { m, useReducedMotion } from "motion/react";
import type { PredictRequest, PredictResponse } from "@/lib/types";
import { useCarPhoto } from "@/lib/carPhotoClient";
import { CarOutlineSvg } from "@/components/sticker/CarOutlineSvg";
import { CarPhotoFrame } from "@/components/sticker/CarPhotoFrame";
import { ARCHETYPE_SPECS, resolveCarArchetype } from "@/components/three/archetypes";
import { ProceduralCar3D, type CarVisualMode } from "@/components/three/ProceduralCar3D";
import { StudioCanvas } from "@/components/three/StudioCanvas";
import { useThreeTheme } from "@/components/three/theme";

type StageMode = CarVisualMode | "photo";

interface CarStage3DProps {
  vehicle: Partial<PredictRequest>;
  result?: PredictResponse | null;
  loading?: boolean;
  preferExplicitBodyType?: boolean;
  compact?: boolean;
  className?: string;
}

const MODES: Array<{ id: StageMode; label: string }> = [
  { id: "studio", label: "3D Studio" },
  { id: "xray", label: "Blueprint" },
  { id: "scan", label: "4D Sweep" },
  { id: "photo", label: "Real Photo" },
];

function StudioLights() {
  const theme = useThreeTheme();
  return (
    <>
      <ambientLight intensity={theme.ambientIntensity} />
      <directionalLight position={[5, 7, 5]} intensity={theme.keyIntensity} />
      <directionalLight position={[-6, 4, -4]} intensity={theme.fillIntensity} />
      <directionalLight position={[0, 3, -6]} intensity={theme.rimIntensity} />
    </>
  );
}

export function CarStage3D({
  vehicle,
  result = null,
  loading = false,
  preferExplicitBodyType = false,
  compact = false,
  className = "",
}: CarStage3DProps) {
  const reduced = useReducedMotion();
  const [mode, setMode] = useState<StageMode>("studio");

  const archetype = resolveCarArchetype(vehicle, preferExplicitBodyType);
  const spec = ARCHETYPE_SPECS[archetype];
  const mileage = Number(vehicle.mileage_miles) || 45000;
  const year = Number(vehicle.year) || 2021;
  const scanTriggerKey = result
    ? `${result.label}-${result.estimated_price_exact}`
    : `${vehicle.make}-${vehicle.model}`;

  const isPhoto = mode === "photo";
  const { data: photoData, loading: photoLoading } = useCarPhoto(
    { make: vehicle.make, model: vehicle.model, year },
    isPhoto
  );

  const stageHeightClass = compact
    ? "h-[220px] w-full sm:h-[260px]"
    : "h-[250px] w-full sm:h-[310px]";

  return (
    <div className={`w-full ${className}`}>
      {isPhoto ? (
        <CarPhotoFrame
          make={vehicle.make}
          model={vehicle.model}
          year={year}
          photo={photoData}
          loading={photoLoading}
          compact={compact}
          className={stageHeightClass}
          onSwitchTo3D={() => setMode("studio")}
        />
      ) : (
        <StudioCanvas
          className={stageHeightClass}
          cameraPosition={compact ? [5.0, 2.25, 5.1] : [4.6, 2.1, 4.9]}
          fov={33}
          frameloop="always"
          ariaLabel={`Interactive 3D ${spec.shortLabel.toLowerCase()} blueprint for ${year} ${vehicle.make ?? ""} ${vehicle.model ?? ""}`}
          fallback={<CarOutlineSvg className="w-full text-ink" />}
        >
          {({ pointerRef, isTouch }) => (
            <>
              <StudioLights />
              <ProceduralCar3D
                archetype={archetype}
                mode={mode}
                mileageMiles={mileage}
                year={year}
                scanTriggerKey={scanTriggerKey}
                pointerRef={pointerRef}
                interactiveTilt
                showGrid
              />
              {!isTouch && (
                <OrbitControls
                  enableZoom={false}
                  enablePan={false}
                  enableDamping
                  dampingFactor={0.08}
                  minPolarAngle={Math.PI * 0.25}
                  maxPolarAngle={Math.PI * 0.47}
                  target={[0, 0.72, 0]}
                />
              )}
            </>
          )}
        </StudioCanvas>
      )}

      {/* Sleek inline mode pill + live Monroney telemetry caption */}
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-hairline pt-2.5">
        <div
          role="radiogroup"
          aria-label="Vehicle view mode"
          className="inline-flex flex-wrap rounded-[2px] border border-hairline bg-subtle p-0.5"
        >
          {MODES.map((mItem) => {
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
                    layoutId={`car-stage-mode-${compact ? "est" : "hero"}`}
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

        <div className="flex items-center gap-2 font-mono-spec text-[10px] uppercase tracking-[0.06em] text-ink-muted">
          <span
            className={`inline-block h-1.5 w-1.5 rounded-full ${
              loading || (isPhoto && photoLoading) ? "animate-pulse bg-signal" : "bg-accent"
            }`}
            aria-hidden="true"
          />
          <span>{spec.label}</span>
        </div>
      </div>
    </div>
  );
}
