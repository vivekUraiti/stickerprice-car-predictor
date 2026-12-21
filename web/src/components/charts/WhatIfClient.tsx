"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { m, useReducedMotion } from "motion/react";
import {
  Area,
  ComposedChart,
  CartesianGrid,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { fetchOptions, postCurve } from "@/lib/api";
import { formatNumber, formatSignedUsd, formatUsd, formatUsdCompact } from "@/lib/format";
import { parseShareParams } from "@/lib/share";
import type { CurveResponse, OptionsData, PredictRequest } from "@/lib/types";
import { DependentCombobox } from "@/components/forms/DependentCombobox";
import { OdometerPrice } from "@/components/sticker/OdometerPrice";
import {
  BlueprintRule,
  KineticHeadline,
  KineticSubheading,
  RevealUp,
} from "@/components/motion";

const WhatIfStage3D = dynamic(
  () => import("@/components/three/WhatIfStage3D").then((mod) => mod.WhatIfStage3D),
  { ssr: false }
);

export function WhatIfClient() {
  const searchParams = useSearchParams();
  const reduced = useReducedMotion();
  const [options, setOptions] = useState<OptionsData | null>(null);
  const [vary, setVary] = useState<"mileage" | "year">("mileage");
  const [vehicle, setVehicle] = useState<PredictRequest>({
    make: "Toyota",
    model: "Camry",
    trim: "SE",
    year: 2021,
    mileage_miles: 45000,
    fuel: "Gasoline",
    transmission: "Automatic",
    drivetrain: "FWD",
    body_type: "Sedan",
  });
  const [curve, setCurve] = useState<CurveResponse | null>(null);
  const [hoveredPoint, setHoveredPoint] = useState<{ x: number; price: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const requestIdRef = useRef(0);

  useEffect(() => {
    const parsed = parseShareParams(searchParams);
    if (Object.keys(parsed).length > 0) {
      setVehicle((prev) => ({
        ...prev,
        ...parsed,
      }));
    }
    fetchOptions()
      .then(setOptions)
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!vehicle.make || !vehicle.model) return;
    const handle = window.setTimeout(async () => {
      const reqId = ++requestIdRef.current;
      setLoading(true);
      setError(null);
      try {
        const res = await postCurve({ ...vehicle, vary });
        if (reqId !== requestIdRef.current) return;
        setCurve(res);
      } catch (err) {
        if (reqId !== requestIdRef.current) return;
        setError(err instanceof Error ? err.message : "Could not load curve.");
      } finally {
        if (reqId === requestIdRef.current) {
          setLoading(false);
        }
      }
    }, 180);
    return () => window.clearTimeout(handle);
  }, [vehicle, vary]);

  const chartData = useMemo(() => {
    if (!curve) return [];
    return curve.points.map((p) => ({
      x: p.x,
      estimated_price_usd: p.estimated_price_usd,
      band: [p.range_low_usd, p.range_high_usd] as [number, number],
    }));
  }, [curve]);

  const sensitivity = useMemo(() => {
    if (!curve || curve.points.length < 2) return null;
    const first = curve.points[0];
    const last = curve.points[curve.points.length - 1];
    const diff = last.estimated_price_usd - first.estimated_price_usd;
    const span = Math.max(last.x - first.x, 1);
    return {
      totalDelta: diff,
      perUnit:
        vary === "mileage"
          ? Math.round((diff / span) * 10_000)
          : Math.round(diff / span),
      unitLabel: vary === "mileage" ? "per +10k miles" : "per newer year",
    };
  }, [curve, vary]);

  const models = options?.models_by_make[vehicle.make] ?? [];
  const trims = options?.trims_by_make_model[`${vehicle.make} ${vehicle.model}`] ?? [];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8 lg:py-14">
      <div className="max-w-2xl">
        <KineticHeadline
          registrationTag="SPEC 03 · SENSITIVITY CURVES"
          lines={["What-If price curves"]}
          waitForPreloader
          className="font-display text-3xl font-black tracking-[-0.035em] text-ink sm:text-5xl"
        />
        <KineticSubheading delay={0.18} waitForPreloader>
          <p className="prose-measure mt-3 text-base leading-relaxed text-ink-muted">
            Hold one vehicle constant and sweep mileage or model year. Shaded
            bands show the empirical 70% test-error range at each point along the
            curve.
          </p>
        </KineticSubheading>
      </div>
      <BlueprintRule thickness="strong" mountImmediate className="mt-5" />

      {/* Controls */}
      <RevealUp mountImmediate delay={0.22}>
      <div className="mt-8 grid grid-cols-1 gap-4 rounded-[2px] border border-frame bg-surface p-4 sm:p-5 md:grid-cols-12">
        <div className="md:col-span-3">
          <DependentCombobox
            id="wi-make"
            label="Make"
            value={vehicle.make}
            options={options?.makes ?? []}
            onChange={(make) =>
              setVehicle((prev) => ({
                ...prev,
                make,
                model: options?.models_by_make[make]?.[0] ?? "",
                trim: "",
                body_type: undefined,
              }))
            }
          />
        </div>
        <div className="md:col-span-3">
          <DependentCombobox
            id="wi-model"
            label="Model"
            value={vehicle.model}
            options={models}
            onChange={(model) =>
              setVehicle((prev) => ({ ...prev, model, trim: "", body_type: undefined }))
            }
          />
        </div>
        <div className="md:col-span-3">
          <DependentCombobox
            id="wi-trim"
            label="Trim (optional)"
            value={vehicle.trim ?? ""}
            options={trims}
            placeholder="Any trim"
            onChange={(trim) => setVehicle((prev) => ({ ...prev, trim }))}
          />
        </div>
        <div className="flex items-end md:col-span-3">
          <div className="grid w-full grid-cols-2 rounded-[2px] border border-hairline bg-subtle p-1">
            {(["mileage", "year"] as const).map((mode) => {
              const active = vary === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setVary(mode)}
                  className={`relative min-h-10 rounded-[2px] text-xs font-semibold transition-colors ${
                    active ? "text-canvas" : "text-ink-muted hover:text-ink"
                  }`}
                >
                  {active && (
                    <m.span
                      layoutId="whatif-mode-pill"
                      transition={
                        reduced
                          ? { duration: 0 }
                          : { type: "spring", stiffness: 420, damping: 34 }
                      }
                      className="absolute inset-0 rounded-[2px] bg-ink"
                    />
                  )}
                  <span className="relative z-10">
                    vs. {mode === "mileage" ? "Mileage" : "Year"}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Thumb-friendly sliders */}
        <div className="border-t border-hairline pt-3 md:col-span-6">
          <div className="flex items-center justify-between">
            <label htmlFor="wi-mileage-slider" className="sticker-label">
              Odometer mileage
            </label>
            <span className="font-mono-spec text-sm font-semibold text-ink">
              {formatNumber(vehicle.mileage_miles)} mi
            </span>
          </div>
          <input
            id="wi-mileage-slider"
            type="range"
            min={1000}
            max={250000}
            step={1000}
            value={Math.min(250000, Math.max(1000, vehicle.mileage_miles))}
            onChange={(e) =>
              setVehicle((prev) => ({ ...prev, mileage_miles: Number(e.target.value) }))
            }
            className="sticker-slider"
          />
        </div>

        <div className="border-t border-hairline pt-3 md:col-span-6">
          <div className="flex items-center justify-between">
            <label htmlFor="wi-year-slider" className="sticker-label">
              Model year
            </label>
            <span className="font-mono-spec text-sm font-semibold text-ink">
              {vehicle.year}
            </span>
          </div>
          <input
            id="wi-year-slider"
            type="range"
            min={1995}
            max={2026}
            step={1}
            value={Math.min(2026, Math.max(1995, vehicle.year))}
            onChange={(e) =>
              setVehicle((prev) => ({ ...prev, year: Number(e.target.value) }))
            }
            className="sticker-slider"
          />
        </div>
      </div>
      </RevealUp>

      {/* 4D Depreciation Elevation Stage */}
      <WhatIfStage3D
        vehicle={vehicle}
        curve={curve}
        vary={vary}
        hoveredPoint={hoveredPoint}
      />

      {/* Sticky live delta badge bar above curve */}
      <div className="sticky top-16 z-20 mt-6 flex flex-wrap items-center justify-between gap-3 rounded-[2px] border-2 border-frame bg-surface/95 px-4 py-3 backdrop-blur-sm sm:px-5">
        <div className="min-w-0">
          <div className="sticker-label">
            {vehicle.year} {vehicle.make} {vehicle.model}
          </div>
          <div className="mt-0.5">
            {curve ? (
              <OdometerPrice
                value={curve.base_price_usd}
                className="text-2xl font-black text-ink sm:text-3xl"
              />
            ) : (
              <span className="font-mono-spec text-lg text-ink-muted">—</span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="text-right">
            <div className="sticker-label">Avg slope</div>
            <div
              className={`font-mono-spec text-base font-semibold sm:text-lg ${
                sensitivity && sensitivity.perUnit < 0 ? "text-danger" : "text-accent-text"
              }`}
            >
              {sensitivity ? formatSignedUsd(sensitivity.perUnit) : "—"}
            </div>
            <div className="font-mono-spec text-[10px] text-ink-muted">
              {sensitivity ? sensitivity.unitLabel : "Calculating…"}
            </div>
          </div>

          <div className="hidden border-l border-hairline pl-4 text-right sm:block">
            <div className="sticker-label">Full-curve shift</div>
            <div className="font-mono-spec text-lg font-semibold text-ink">
              {sensitivity ? formatSignedUsd(sensitivity.totalDelta) : "—"}
            </div>
            <div className="font-mono-spec text-[10px] text-ink-muted">
              Across plotted range
            </div>
          </div>
        </div>
      </div>

      {/* Chart */}
      <RevealUp className="mt-5 rounded-[2px] border border-frame bg-surface p-4 sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-lg font-extrabold text-ink">
            Estimated advertised price vs. {vary === "mileage" ? "mileage" : "model year"}
          </h2>
          {loading && (
            <span className="font-mono-spec text-xs text-ink-muted">Updating…</span>
          )}
        </div>

        {error ? (
          <p role="alert" className="py-12 text-center text-sm text-danger">
            {error}
          </p>
        ) : (
          <div className="h-[290px] w-full sm:h-[360px]">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={chartData}
                margin={{ top: 12, right: 12, left: 0, bottom: 8 }}
                onMouseMove={(state) => {
                  const payload = state?.activePayload?.[0]?.payload as
                    | { x?: number; estimated_price_usd?: number }
                    | undefined;
                  if (
                    payload &&
                    typeof payload.x === "number" &&
                    typeof payload.estimated_price_usd === "number"
                  ) {
                    setHoveredPoint((prev) =>
                      prev && prev.x === payload.x
                        ? prev
                        : { x: payload.x!, price: payload.estimated_price_usd! }
                    );
                  }
                }}
                onMouseLeave={() => setHoveredPoint(null)}
              >
                <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="2 2" />
                <XAxis
                  dataKey="x"
                  tickFormatter={(v) => (vary === "mileage" ? `${Math.round(v / 1000)}k` : String(v))}
                  stroke="var(--ink-secondary)"
                  fontSize={11}
                  minTickGap={22}
                  style={{ fontFamily: "var(--font-ibm-mono), monospace" }}
                />
                <YAxis
                  tickFormatter={(v) => formatUsdCompact(Number(v))}
                  stroke="var(--ink-secondary)"
                  fontSize={11}
                  width={56}
                  style={{ fontFamily: "var(--font-ibm-mono), monospace" }}
                />
                <Tooltip
                  allowEscapeViewBox={{ x: false, y: true }}
                  wrapperStyle={{ maxWidth: "220px", pointerEvents: "none", zIndex: 20 }}
                  formatter={(val: unknown, name: string) => {
                    if (Array.isArray(val)) {
                      return [`${formatUsd(val[0])}–${formatUsd(val[1])}`, "70% band"];
                    }
                    if (name === "estimated_price_usd") {
                      return [formatUsd(Number(val)), "Estimate"];
                    }
                    return [String(val), name];
                  }}
                  labelFormatter={(label) =>
                    vary === "mileage"
                      ? `${formatNumber(Number(label))} mi`
                      : `Year ${label}`
                  }
                  contentStyle={{
                    backgroundColor: "var(--bg-surface)",
                    borderColor: "var(--border-strong)",
                    borderRadius: "2px",
                    fontSize: "11px",
                    padding: "6px 8px",
                    whiteSpace: "normal",
                    fontFamily: "var(--font-ibm-mono), monospace",
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="band"
                  fill="var(--accent-primary)"
                  fillOpacity={0.14}
                  stroke="none"
                  isAnimationActive={!reduced}
                />
                <Line
                  type="monotone"
                  dataKey="estimated_price_usd"
                  stroke="var(--accent-primary)"
                  strokeWidth={2.5}
                  dot={{ r: 2.5, fill: "var(--accent-primary)" }}
                  activeDot={{ r: 5 }}
                  isAnimationActive={!reduced}
                />
                {curve && (
                  <ReferenceLine
                    x={curve.base_value}
                    stroke="var(--ink-primary)"
                    strokeDasharray="4 3"
                  />
                )}
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        )}
      </RevealUp>
    </div>
  );
}
