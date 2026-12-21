"use client";

import * as React from "react";
import { useEffect } from "react";
import { useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { formatUsd } from "@/lib/format";
import type { PredictRequest, PredictResponse } from "@/lib/types";
import { ARCHETYPE_SPECS, resolveCarArchetype } from "@/components/three/archetypes";
import { ProceduralCar3D } from "@/components/three/ProceduralCar3D";
import { StudioCanvas } from "@/components/three/StudioCanvas";
import { useThreeTheme } from "@/components/three/theme";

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

export function CompareStage3D({ slots, lowestPrice }: CompareStage3DProps) {
  const count = slots.length;
  const baySpacing = count === 3 ? 3.7 : 4.55;
  const carScale = count === 3 ? 0.68 : 0.78;

  const getOffsetX = (idx: number) => {
    if (count === 1) return 0;
    return (idx - (count - 1) / 2) * baySpacing;
  };

  return (
    <div className="mt-6 rounded-[2px] border border-frame bg-surface p-3 sm:p-4">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 font-mono-spec text-[10px] uppercase tracking-[0.06em] text-ink-muted">
        <span className="font-semibold text-ink">
          Twin/Multi-Bay 3D Showroom · Single Shared WebGL Context
        </span>
        <span>Lowest estimate highlighted in forest green</span>
      </div>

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
                  mode="studio"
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

      {/* Bay telemetry legend */}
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
              <span className="shrink-0 font-semibold text-ink">
                {slot.loading
                  ? "…"
                  : slot.result
                    ? `${formatUsd(slot.result.estimated_price_usd)}${isLowest ? " ★" : ""}`
                    : "—"}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
