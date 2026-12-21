"use client";

import * as React from "react";
import { useEffect, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Edges } from "@react-three/drei";
import * as THREE from "three";
import { useMarket } from "@/lib/MarketContext";
import { formatMoney, formatNumber } from "@/lib/format";
import type { InsightsData, MetricsData } from "@/lib/types";
import { StudioCanvas, type PointerRefState } from "@/components/three/StudioCanvas";
import { useThreeTheme } from "@/components/three/theme";

interface PipelineBlueprint3DProps {
  insights: InsightsData | null;
  metrics: MetricsData | null;
}

function PipelinePlates({
  activeStage,
  onSelectStage,
  pointerRef,
  scrollRef,
}: {
  activeStage: number;
  onSelectStage: (idx: number) => void;
  pointerRef: React.MutableRefObject<PointerRefState>;
  scrollRef: React.MutableRefObject<number>;
}) {
  const theme = useThreeTheme();
  const { invalidate } = useThree();
  const rigRef = useRef<THREE.Group>(null);
  const pulseRef = useRef<THREE.Mesh>(null);
  const plateRefs = useRef<Array<THREE.Group | null>>([]);
  const plateX = [-2.55, -0.85, 0.85, 2.55];

  useEffect(() => {
    invalidate();
  }, [activeStage, theme.isDark, invalidate]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    let more = false;

    if (rigRef.current) {
      const ty = pointerRef.current.x * 0.16 - 0.16;
      const tx = pointerRef.current.y * 0.08 + 0.08;
      const ny = THREE.MathUtils.damp(rigRef.current.rotation.y, ty, 6.5, dt);
      const nx = THREE.MathUtils.damp(rigRef.current.rotation.x, tx, 6.5, dt);
      if (Math.abs(ny - ty) > 0.001 || Math.abs(nx - tx) > 0.001) more = true;
      rigRef.current.rotation.y = ny;
      rigRef.current.rotation.x = nx;
    }

    const scrollDrivenIdx = Math.min(3, Math.max(0, Math.floor(scrollRef.current * 3.99)));
    const targetX = plateX[activeStage >= 0 ? activeStage : scrollDrivenIdx];

    if (pulseRef.current) {
      const nx = THREE.MathUtils.damp(pulseRef.current.position.x, targetX, 7.5, dt);
      if (Math.abs(nx - targetX) > 0.003) more = true;
      pulseRef.current.position.x = nx;
    }

    for (let i = 0; i < 4; i++) {
      const g = plateRefs.current[i];
      if (!g) continue;
      const isActive = i === activeStage;
      const targetY = isActive ? 0.24 : 0.0;
      const ny = THREE.MathUtils.damp(g.position.y, targetY, 8, dt);
      if (Math.abs(ny - targetY) > 0.002) more = true;
      g.position.y = ny;
    }

    if (more) invalidate();
  });

  return (
    <group ref={rigRef} rotation={[0.08, -0.16, 0]}>
      <ambientLight intensity={theme.ambientIntensity} />
      <directionalLight position={[5, 8, 6]} intensity={theme.keyIntensity} />
      <directionalLight position={[-5, 3, -4]} intensity={theme.fillIntensity} />

      <gridHelper
        args={[7.8, 16, theme.gridPrimary, theme.gridSecondary]}
        position={[0, -0.92, 0]}
      />

      {/* Horizontal CAD conduit spine connecting all 4 plates */}
      <mesh position={[0, -0.02, -0.25]}>
        <boxGeometry args={[5.5, 0.035, 0.05]} />
        <meshBasicMaterial color={theme.gridPrimary} transparent opacity={0.7} />
      </mesh>

      {/* Active forest-green blueprint energy beam pulse along conduit */}
      <mesh ref={pulseRef} position={[plateX[activeStage], -0.02, -0.25]}>
        <boxGeometry args={[0.92, 0.09, 0.14]} />
        <meshBasicMaterial color={theme.accent} />
      </mesh>

      {plateX.map((x, idx) => {
        const isActive = idx === activeStage;
        const heightScale = [1.55, 1.38, 1.65, 1.44][idx];
        return (
          <group
            key={idx}
            position={[x, 0, idx * -0.12 + 0.18]}
            ref={(el) => {
              plateRefs.current[idx] = el;
            }}
            onClick={(e) => {
              e.stopPropagation();
              onSelectStage(idx);
            }}
          >
            {/* Floating architectural blueprint plate */}
            <mesh>
              <boxGeometry args={[1.18, heightScale, 0.08]} />
              <meshStandardMaterial
                color={isActive ? theme.accent : theme.clay}
                transparent
                opacity={isActive ? 0.88 : 0.82}
                roughness={0.35}
                metalness={0.08}
              />
              <Edges threshold={20} color={isActive ? theme.edgeInk : theme.edgeMuted} />
            </mesh>

            {/* Inner wireframe blueprint layer symbolizing pipeline internals */}
            <mesh position={[0, 0, 0.08]}>
              <boxGeometry args={[0.88, heightScale * 0.56, 0.025]} />
              <meshBasicMaterial
                color={isActive ? theme.signal : theme.accent}
                wireframe
                transparent
                opacity={0.75}
              />
            </mesh>

            {/* Amber registration badge cap */}
            <mesh position={[0, heightScale / 2 + 0.055, 0]}>
              <boxGeometry args={[0.42, 0.055, 0.11]} />
              <meshBasicMaterial color={isActive ? theme.signal : theme.edgeInk} />
            </mesh>

            {/* Floor registration anchor */}
            <mesh position={[0, -heightScale / 2 - (0.92 - heightScale / 2) / 2, 0]}>
              <boxGeometry args={[0.025, 0.92 - heightScale / 2, 0.025]} />
              <meshBasicMaterial
                color={isActive ? theme.accent : theme.gridPrimary}
                transparent
                opacity={0.55}
              />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

export function PipelineBlueprint3D({ insights, metrics }: PipelineBlueprint3DProps) {
  const { market, isRussia } = useMarket();
  const [activeStage, setActiveStage] = useState(0);
  const scrollRef = useRef(0);
  const invalidateRef = useRef<(() => void) | null>(null);

  const stages = [
    {
      num: "01",
      title: isRussia ? "Drom.ru Data" : "Cars.com Data",
      stat: insights
        ? `${formatNumber(insights.data_quality.raw_rows)} → ${formatNumber(insights.data_quality.clean_rows)}`
        : "1.6M raw listings",
      detail: isRussia ? "₽50k–₽50M filter, year >= 1980, advert date check, URL + duplicate-car deduplication." : "Used-only filter, valid price/year/mileage bounds, 17-char VIN check & deduplication.",
    },
    {
      num: "02",
      title: "Leakage-Safe Prep",
      stat: `${metrics?.features.length ?? 17} shared features`,
      detail: isRussia ? "Age at advert date (2025-06-01 benchmark), median numeric imputer, and TargetEncoder." : "Fixed CAR_YEAR = 2026, median numeric imputation, and train-only TargetEncoder.",
    },
    {
      num: "03",
      title: "LightGBM Model",
      stat: metrics
        ? `R² ${metrics.test_scores.R2.toFixed(4)} · MAE ${formatMoney(metrics.test_scores.MAE, market)}`
        : "log1p / expm1 target",
      detail: "Gradient-boosted trees trained on log-transformed advertised prices (seed 42).",
    },
    {
      num: "04",
      title: isRussia ? "ПТС Caliper" : "Monroney Band",
      stat: insights
        ? `${insights.typical_range_percentiles.coverage_pct}% empirical range`
        : "P15–P85 error bands",
      detail: "Residual percentiles per price band returned with zero VIN/ZIP logging or storage.",
    },
  ];

  useEffect(() => {
    const onScroll = () => {
      const doc = document.documentElement;
      const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
      const prog = Math.min(1, Math.max(0, window.scrollY / maxScroll));
      scrollRef.current = prog;
      const idx = Math.min(3, Math.max(0, Math.floor(prog * 3.99)));
      setActiveStage((prev) => (prev === idx ? prev : idx));
      invalidateRef.current?.();
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const current = stages[activeStage];

  return (
    <section className="mt-8 rounded-[2px] border-2 border-frame bg-surface p-4 sm:p-5">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="sticker-label">4D Pipeline Blueprint Plates · Scroll or Click Stages</div>
        <span className="font-mono-spec text-[10px] uppercase tracking-[0.06em] text-accent-text">
          Stage {current.num} / 04 Active
        </span>
      </div>

      <StudioCanvas
        className="h-[205px] w-full sm:h-[245px]"
        cameraPosition={[0.3, 1.35, 6.4]}
        fov={34}
        frameloop="demand"
        ariaLabel="Four floating 3D blueprint plates illustrating the StickerPrice ML pipeline"
        onCanvasReady={(inv) => {
          invalidateRef.current = inv;
        }}
        fallback={
          <div className="flex h-full items-center justify-center rounded-[2px] border border-dashed border-hairline bg-subtle/40 font-mono-spec text-xs text-ink-muted">
            {stages.map((s) => `${s.num} ${s.title}`).join(" → ")}
          </div>
        }
      >
        {({ pointerRef }) => (
          <PipelinePlates
            activeStage={activeStage}
            onSelectStage={setActiveStage}
            pointerRef={pointerRef}
            scrollRef={scrollRef}
          />
        )}
      </StudioCanvas>

      <div className="mt-3 grid grid-cols-2 gap-2 border-t border-hairline pt-3 sm:grid-cols-4">
        {stages.map((stage, idx) => {
          const active = idx === activeStage;
          return (
            <button
              key={stage.num}
              type="button"
              onClick={() => setActiveStage(idx)}
              className={`rounded-[2px] border p-2.5 text-left transition-colors ${
                active
                  ? "border-accent bg-accent/10"
                  : "border-hairline bg-subtle/50 hover:border-frame"
              }`}
            >
              <div className="font-mono-spec text-[10px] font-semibold uppercase text-ink-muted">
                {stage.num} · {stage.title}
              </div>
              <div className="font-mono-spec mt-1 text-xs font-semibold text-ink">
                {stage.stat}
              </div>
            </button>
          );
        })}
      </div>
      <p className="mt-2.5 text-xs leading-relaxed text-ink-muted">{current.detail}</p>
    </section>
  );
}
