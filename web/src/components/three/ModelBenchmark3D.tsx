"use client";

import * as React from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Edges } from "@react-three/drei";
import { m, useReducedMotion } from "motion/react";
import * as THREE from "three";
import { useMarket } from "@/lib/MarketContext";
import { formatMoney } from "@/lib/format";
import type { InsightsData, LeaderboardRow, MetricsData } from "@/lib/types";
import { StudioCanvas, type PointerRefState } from "@/components/three/StudioCanvas";
import { useThreeTheme } from "@/components/three/theme";

type BenchmarkMetric = "R2" | "MAE" | "RMSE" | "BAND";

interface ModelBenchmark3DProps {
  metrics: MetricsData;
  insights: InsightsData;
  activeModel: string | null;
  onHoverModel: (model: string | null) => void;
}

function BenchmarkScene({
  scoredRows,
  targetR2,
  insights,
  metric,
  activeModel,
  onHoverModel,
  pointerRef,
}: {
  scoredRows: Array<LeaderboardRow & { MAE: number; RMSE: number; R2: number }>;
  targetR2: number;
  insights: InsightsData;
  metric: BenchmarkMetric;
  activeModel: string | null;
  onHoverModel: (model: string | null) => void;
  pointerRef: React.MutableRefObject<PointerRefState>;
}) {
  const theme = useThreeTheme();
  const { invalidate } = useThree();
  const groupRef = useRef<THREE.Group>(null);
  const colRefs = useRef<Array<THREE.Mesh | null>>([]);
  const bandRefs = useRef<Array<THREE.Mesh | null>>([]);

  const items = useMemo(() => {
    if (metric === "BAND") {
      const bands = insights.error_bands;
      const maxSpan = Math.max(...bands.map((b) => Math.max(Math.abs(b.p15), b.p85)), 1);
      return bands.map((b, idx) => ({
        key: b.band,
        x: (idx / Math.max(1, bands.length - 1) - 0.5) * 5.2,
        lowH: Math.max(0.12, (Math.abs(b.p15) / maxSpan) * 1.15),
        highH: Math.max(0.12, (b.p85 / maxSpan) * 1.15),
        isWinner: idx === 2,
        band: b,
      }));
    }

    const maxVal =
      metric === "R2"
        ? 1.0
        : Math.max(...scoredRows.map((r) => (metric === "MAE" ? r.MAE : r.RMSE)), 1);
    return scoredRows.map((row, idx) => {
      const raw = metric === "R2" ? Math.max(0.05, row.R2) : metric === "MAE" ? row.MAE : row.RMSE;
      const h = Math.max(0.1, (raw / maxVal) * 2.15);
      return {
        key: row.model,
        x:
          scoredRows.length === 1
            ? 0
            : (idx / Math.max(1, scoredRows.length - 1) - 0.5) * 5.6,
        h,
        isWinner: row.is_winner,
        row,
      };
    });
  }, [scoredRows, insights, metric]);

  useEffect(() => {
    invalidate();
  }, [metric, activeModel, theme.isDark, invalidate]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    let more = false;

    if (groupRef.current) {
      const ty = pointerRef.current.x * 0.18 - 0.2;
      const tx = pointerRef.current.y * 0.06 + 0.04;
      const ny = THREE.MathUtils.damp(groupRef.current.rotation.y, ty, 7, dt);
      const nx = THREE.MathUtils.damp(groupRef.current.rotation.x, tx, 7, dt);
      if (Math.abs(ny - ty) > 0.001 || Math.abs(nx - tx) > 0.001) more = true;
      groupRef.current.rotation.y = ny;
      groupRef.current.rotation.x = nx;
    }

    if (metric !== "BAND") {
      items.forEach((it, idx) => {
        const mesh = colRefs.current[idx];
        if (!mesh || !("h" in it)) return;
        const target = it.h;
        const nextY = THREE.MathUtils.damp(mesh.scale.y, target, 8, dt);
        if (Math.abs(nextY - target) > 0.002) more = true;
        mesh.scale.y = nextY;
        mesh.position.y = nextY / 2 + 0.02;
      });
    } else {
      items.forEach((it, idx) => {
        const mesh = bandRefs.current[idx];
        if (!mesh || !("highH" in it)) return;
        const total = it.lowH + it.highH;
        const center = (it.highH - it.lowH) / 2 + 1.15;
        const nextY = THREE.MathUtils.damp(mesh.scale.y, total, 8, dt);
        const nextPos = THREE.MathUtils.damp(mesh.position.y, center, 8, dt);
        if (Math.abs(nextY - total) > 0.002 || Math.abs(nextPos - center) > 0.002) more = true;
        mesh.scale.y = nextY;
        mesh.position.y = nextPos;
      });
    }

    if (more) invalidate();
  });

  const targetR2Height = targetR2 * 2.15 + 0.02;

  return (
    <group ref={groupRef} rotation={[0.04, -0.2, 0]}>
      <ambientLight intensity={theme.ambientIntensity} />
      <directionalLight position={[6, 8, 6]} intensity={theme.keyIntensity} />
      <directionalLight position={[-6, 4, -5]} intensity={theme.fillIntensity} />

      <gridHelper
        args={[7.4, 14, theme.gridPrimary, theme.gridSecondary]}
        position={[0, 0.002, 0]}
      />

      {metric !== "BAND" ? (
        <>
          {metric === "R2" && (
            <mesh position={[0, targetR2Height, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[6.4, 1.5]} />
              <meshBasicMaterial
                color={theme.signal}
                transparent
                opacity={0.18}
                side={THREE.DoubleSide}
                depthWrite={false}
              />
            </mesh>
          )}
          {items.map((it, idx) => {
            if (!("h" in it)) return null;
            const isActive = activeModel === it.key;
            const fill = isActive ? theme.signal : it.isWinner ? theme.accent : theme.clay;
            return (
              <mesh
                key={it.key}
                ref={(el) => {
                  colRefs.current[idx] = el;
                }}
                position={[it.x, it.h / 2 + 0.02, 0]}
                scale={[1, it.h, 1]}
                onPointerOver={(e) => {
                  e.stopPropagation();
                  onHoverModel(it.key);
                  invalidate();
                }}
                onPointerOut={() => {
                  onHoverModel(null);
                  invalidate();
                }}
              >
                <boxGeometry args={[0.5, 1, 0.62]} />
                <meshStandardMaterial color={fill} roughness={0.48} metalness={0.04} />
                <Edges threshold={20} color={theme.edgeInk} />
              </mesh>
            );
          })}
        </>
      ) : (
        <>
          <mesh position={[0, 1.15, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[6.4, 1.6]} />
            <meshBasicMaterial
              color={theme.edgeInk}
              transparent
              opacity={0.09}
              side={THREE.DoubleSide}
              depthWrite={false}
            />
          </mesh>
          {items.map((it, idx) => {
            if (!("highH" in it)) return null;
            const total = it.lowH + it.highH;
            const center = (it.highH - it.lowH) / 2 + 1.15;
            const isActive = activeModel === it.key;
            return (
              <group key={it.key} position={[it.x, 0, 0]}>
                <mesh
                  ref={(el) => {
                    bandRefs.current[idx] = el;
                  }}
                  position={[0, center, 0]}
                  scale={[1, total, 1]}
                  onPointerOver={(e) => {
                    e.stopPropagation();
                    onHoverModel(it.key);
                    invalidate();
                  }}
                  onPointerOut={() => {
                    onHoverModel(null);
                    invalidate();
                  }}
                >
                  <boxGeometry args={[0.56, 1, 0.62]} />
                  <meshStandardMaterial
                    color={isActive ? theme.signal : theme.accent}
                    transparent
                    opacity={isActive ? 0.92 : 0.72}
                    roughness={0.4}
                  />
                  <Edges threshold={20} color={theme.edgeInk} />
                </mesh>
                <mesh position={[0, 0.56, 0]}>
                  <boxGeometry args={[0.025, 1.12, 0.025]} />
                  <meshBasicMaterial color={theme.gridPrimary} transparent opacity={0.5} />
                </mesh>
              </group>
            );
          })}
        </>
      )}
    </group>
  );
}

export function ModelBenchmark3D({
  metrics,
  insights,
  activeModel,
  onHoverModel,
}: ModelBenchmark3DProps) {
  const { market } = useMarket();
  const reduced = useReducedMotion();

  const scoredRows = useMemo(
    () =>
      metrics.leaderboard.filter(
        (r): r is LeaderboardRow & { MAE: number; RMSE: number; R2: number } =>
          typeof r.R2 === "number" && typeof r.MAE === "number" && typeof r.RMSE === "number"
      ),
    [metrics.leaderboard]
  );

  const hasFullLeaderboard = scoredRows.length > 1;
  const [metric, setMetric] = useState<BenchmarkMetric>(
    hasFullLeaderboard ? "R2" : "BAND"
  );

  useEffect(() => {
    setMetric(hasFullLeaderboard ? "R2" : "BAND");
  }, [hasFullLeaderboard, market]);

  const activeLeaderboardRow =
    scoredRows.find((r) => r.model === activeModel) ??
    scoredRows.find((r) => r.is_winner) ??
    scoredRows[0];

  const activeBand =
    insights.error_bands.find((b) => b.band === activeModel) ??
    insights.error_bands[2] ??
    insights.error_bands[0];

  const tabs: Array<{ id: BenchmarkMetric; label: string }> = hasFullLeaderboard
    ? [
        { id: "R2", label: "Val R²" },
        { id: "MAE", label: "Val MAE" },
        { id: "RMSE", label: "Val RMSE" },
        { id: "BAND", label: "70% Band" },
      ]
    : [
        { id: "BAND", label: "70% Error Calipers" },
        { id: "R2", label: "Test R² vs 0.90" },
      ];

  return (
    <section className="mt-8 rounded-[2px] border-2 border-frame bg-surface p-4 sm:p-5">
      <div className="flex flex-col gap-3 border-b border-hairline pb-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="sticker-label">3D Model Benchmark &amp; 70% Caliper Prisms</div>
          <h2 className="font-display mt-0.5 text-lg font-extrabold text-ink sm:text-xl">
            {metric === "BAND"
              ? `Empirical P15–P85 residual caliper by ${market === "ru" ? "RUB" : "USD"} price band`
              : `${scoredRows.length} persisted benchmark(s) — ${metric === "R2" ? "R² vs 0.90 target" : `${metric} (lower is better)`}`}
          </h2>
        </div>

        <div className="inline-flex flex-wrap rounded-[2px] border border-hairline bg-subtle p-0.5 text-[11px]">
          {tabs.map((tab) => {
            const active = metric === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  onHoverModel(null);
                  setMetric(tab.id);
                }}
                className={`relative min-h-8 rounded-[2px] px-2.5 font-mono-spec font-semibold transition-colors ${
                  active ? "text-canvas" : "text-ink-muted hover:text-ink"
                }`}
              >
                {active && (
                  <m.span
                    layoutId={`model-3d-metric-${market}`}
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
      </div>

      <StudioCanvas
        className="mt-2 h-[225px] w-full sm:h-[260px]"
        cameraPosition={[0.4, 2.75, 7.2]}
        fov={33}
        frameloop="demand"
        ariaLabel="3D model benchmark columns and error caliper prisms"
      >
        {({ pointerRef }) => (
          <BenchmarkScene
            scoredRows={scoredRows}
            targetR2={metrics.target_r2}
            insights={insights}
            metric={metric}
            activeModel={activeModel}
            onHoverModel={onHoverModel}
            pointerRef={pointerRef}
          />
        )}
      </StudioCanvas>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-hairline pt-2.5 font-mono-spec text-[11px]">
        {metric !== "BAND" && activeLeaderboardRow ? (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-ink">
            <span className="inline-block h-2.5 w-2.5 rounded-[1px] bg-accent" aria-hidden="true" />
            <strong>{activeLeaderboardRow.model}</strong>
            <span>R² {activeLeaderboardRow.R2.toFixed(4)}</span>
            <span>MAE {formatMoney(activeLeaderboardRow.MAE, market)}</span>
            <span>RMSE {formatMoney(activeLeaderboardRow.RMSE, market)}</span>
          </div>
        ) : activeBand ? (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-ink">
            <span className="inline-block h-2.5 w-2.5 rounded-[1px] bg-accent" aria-hidden="true" />
            <strong>{activeBand.band}</strong>
            <span className="text-danger">{formatMoney(activeBand.p15, market)}</span>
            <span>to</span>
            <span className="text-accent-text">+{formatMoney(activeBand.p85, market)}</span>
            <span className="text-ink-muted">
              (MAE {formatMoney(activeBand.mae, market)})
            </span>
          </div>
        ) : null}
        <span className="text-[10px] uppercase tracking-[0.05em] text-ink-muted">
          Hover prisms to inspect residual bounds
        </span>
      </div>
    </section>
  );
}
