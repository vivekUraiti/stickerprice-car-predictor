"use client";

import * as React from "react";
import { useEffect, useState } from "react";
import { OrbitControls } from "@react-three/drei";
import { m, useReducedMotion } from "motion/react";
import { useMarket } from "@/lib/MarketContext";
import type { MarketId, PredictRequest, PredictResponse } from "@/lib/types";
import { useCarPhoto } from "@/lib/carPhotoClient";
import { CarBlueprint2D } from "@/components/sticker/CarBlueprint2D";
import { CarPhotoFrame } from "@/components/sticker/CarPhotoFrame";
import { ARCHETYPE_SPECS, resolveCarArchetype } from "@/components/three/archetypes";
import { ProceduralCar3D, type CarVisualMode } from "@/components/three/ProceduralCar3D";
import { StudioCanvas } from "@/components/three/StudioCanvas";
import { useThreeTheme } from "@/components/three/theme";

type StageMode = "blueprint2d" | CarVisualMode | "photo";

interface CarStage3DProps {
  vehicle: Partial<PredictRequest> & {
    drive?: string | null;
    steering?: string | null;
    needs_repair?: boolean;
  };
  result?: PredictResponse | { label: string; estimated_price_exact: number } | null;
  loading?: boolean;
  preferExplicitBodyType?: boolean;
  compact?: boolean;
  default2D?: boolean;
  marketOverride?: MarketId;
  className?: string;
}

const MODES: Array<{ id: StageMode; label: string }> = [
  { id: "blueprint2d", label: "2D Blueprint" },
  { id: "photo", label: "Real Photo" },
  { id: "studio", label: "3D Studio" },
  { id: "xray", label: "3D X-Ray" },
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
  default2D = false,
  marketOverride,
  className = "",
}: CarStage3DProps) {
  const { market: ctxMarket } = useMarket();
  const market = marketOverride ?? ctxMarket;
  const reduced = useReducedMotion();
  const [mode, setMode] = useState<StageMode>(default2D ? "blueprint2d" : "blueprint2d");

  // On desktop fine-pointer devices, upgrade default USA hero stage to 3D Studio unless default2D is requested
  useEffect(() => {
    if (default2D || reduced) return;
    if (typeof window !== "undefined" && window.matchMedia("(min-width: 1024px) and (pointer: fine)").matches) {
      setMode("studio");
    }
  }, [default2D, reduced]);

  const archetype = resolveCarArchetype(vehicle, preferExplicitBodyType);
  const spec = ARCHETYPE_SPECS[archetype];
  const mileage = Number(vehicle.mileage_miles) || 45000;
  const year = Number(vehicle.year) || 2021;
  const scanTriggerKey = result
    ? `${result.label}-${result.estimated_price_exact}`
    : `${vehicle.make}-${vehicle.model}`;

  const isPhoto = mode === "photo";
  const is2D = mode === "blueprint2d";
  const { data: photoData, loading: photoLoading } = useCarPhoto(
    { make: vehicle.make, model: vehicle.model, year },
    isPhoto
  );

  const stageHeightClass = compact
    ? "h-[215px] w-full sm:h-[250px]"
    : "h-[235px] w-full sm:h-[295px]";

  return (
    <div className={`w-full ${className}`}>
      {is2D ? (
        <CarBlueprint2D
          make={vehicle.make}
          model={vehicle.model}
          bodyType={vehicle.body_type}
          year={year}
          drive={vehicle.drive ?? vehicle.drivetrain}
          steering={vehicle.steering}
          needsRepair={Boolean(vehicle.needs_repair)}
          market={market}
          className="flex min-h-[205px] items-center justify-center sm:min-h-[250px]"
        />
      ) : isPhoto ? (
        <CarPhotoFrame
          make={vehicle.make}
          model={vehicle.model}
          year={year}
          photo={photoData}
          loading={photoLoading}
          compact={compact}
          className={stageHeightClass}
          onSwitchTo3D={() => setMode("blueprint2d")}
        />
      ) : (
        <StudioCanvas
          className={stageHeightClass}
          cameraPosition={compact ? [5.0, 2.25, 5.1] : [4.6, 2.1, 4.9]}
          fov={33}
          frameloop="always"
          ariaLabel={`Interactive 3D ${spec.shortLabel.toLowerCase()} blueprint for ${year} ${vehicle.make ?? ""} ${vehicle.model ?? ""}`}
          fallback={
            <CarBlueprint2D
              make={vehicle.make}
              model={vehicle.model}
              bodyType={vehicle.body_type}
              year={year}
              market={market}
            />
          }
        >
          {({ pointerRef, isTouch }) => (
            <>
              <StudioLights />
              <ProceduralCar3D
                archetype={archetype}
                mode={mode === "xray" ? "xray" : "studio"}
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
                    layoutId={`car-stage-mode-${market}-${compact ? "est" : "hero"}`}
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
          <span>{spec.shortLabel}</span>
        </div>
      </div>
    </div>
  );
}
