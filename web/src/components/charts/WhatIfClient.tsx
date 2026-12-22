"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { m, useReducedMotion } from "motion/react";
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  fetchOptions,
  fetchRuOptions,
  postCurve,
  postRuCurve,
} from "@/lib/api";
import { useMarket } from "@/lib/MarketContext";
import {
  formatDistance,
  formatMoney,
  formatMoneyCompact,
  formatNumber,
  formatSignedMoney,
} from "@/lib/format";
import { US_MAX_YEAR, US_MIN_YEAR } from "@/lib/schemas";
import { parseRuShareParams, parseShareParams } from "@/lib/share";
import type {
  OptionsData,
  PredictRequest,
  RuOptionsData,
  RuPredictRequest,
} from "@/lib/types";
import { DEFAULT_RU_CAR } from "@/components/forms/RussiaPassportEstimator";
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

interface UnifiedCurvePoint {
  x: number;
  price: number;
  band: [number, number];
}

export function WhatIfClient() {
  const { market, isRussia } = useMarket();
  const searchParams = useSearchParams();
  const reduced = useReducedMotion();

  const [usOptions, setUsOptions] = useState<OptionsData | null>(null);
  const [ruOptions, setRuOptions] = useState<RuOptionsData | null>(null);
  const [vary, setVary] = useState<"distance" | "year">("distance");

  const [usVehicle, setUsVehicle] = useState<PredictRequest>({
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

  const [ruVehicle, setRuVehicle] = useState<RuPredictRequest>(DEFAULT_RU_CAR);

  const [points, setPoints] = useState<UnifiedCurvePoint[]>([]);
  const [baseValue, setBaseValue] = useState<number>(45000);
  const [basePrice, setBasePrice] = useState<number | null>(null);
  const [hoveredPoint, setHoveredPoint] = useState<{ x: number; price: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const requestIdRef = useRef(0);

  useEffect(() => {
    const parsedUs = parseShareParams(searchParams);
    if (Object.keys(parsedUs).length > 0) {
      setUsVehicle((prev) => ({ ...prev, ...parsedUs }));
    }
    const parsedRu = parseRuShareParams(searchParams);
    if (Object.keys(parsedRu).length > 0) {
      setRuVehicle((prev) => ({ ...prev, ...parsedRu }));
    }
    fetchOptions().then(setUsOptions).catch(() => {});
    fetchRuOptions().then(setRuOptions).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    setPoints([]);
    setBasePrice(null);
    setHoveredPoint(null);
    setError(null);
    setLoading(true);
  }, [isRussia]);

  useEffect(() => {
    setHoveredPoint(null);
    const reqId = ++requestIdRef.current;
    const handle = window.setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        if (isRussia) {
          if (!ruVehicle.brand || !ruVehicle.name) return;
          const res = await postRuCurve({
            ...ruVehicle,
            vary: vary === "distance" ? "mileage_km" : "year",
          });
          if (reqId !== requestIdRef.current) return;
          setBaseValue(res.base_value);
          setBasePrice(res.base_price_rub);
          setPoints(
            res.points.map((p) => ({
              x: p.x,
              price: p.estimated_price_rub,
              band: [p.range_low_rub, p.range_high_rub],
            }))
          );
        } else {
          if (!usVehicle.make || !usVehicle.model) return;
          const res = await postCurve({
            ...usVehicle,
            vary: vary === "distance" ? "mileage" : "year",
          });
          if (reqId !== requestIdRef.current) return;
          setBaseValue(res.base_value);
          setBasePrice(res.base_price_usd);
          setPoints(
            res.points.map((p) => ({
              x: p.x,
              price: p.estimated_price_usd,
              band: [p.range_low_usd, p.range_high_usd],
            }))
          );
        }
      } catch (err) {
        if (reqId !== requestIdRef.current) return;
        setError(err instanceof Error ? err.message : "Could not load curve.");
      } finally {
        if (reqId === requestIdRef.current) {
          setLoading(false);
        }
      }
    }, 170);
    return () => {
      window.clearTimeout(handle);
      requestIdRef.current += 1;
    };
  }, [isRussia, usVehicle, ruVehicle, vary]);

  const sensitivity = useMemo(() => {
    if (points.length < 2) return null;
    const first = points[0];
    const last = points[points.length - 1];
    const diff = last.price - first.price;
    const span = Math.max(last.x - first.x, 1);
    return {
      totalDelta: diff,
      perUnit:
        vary === "distance"
          ? Math.round((diff / span) * 10_000)
          : Math.round(diff / span),
      unitLabel:
        vary === "distance"
          ? isRussia
            ? "per +10k km"
            : "per +10k miles"
          : "per newer year",
    };
  }, [points, vary, isRussia]);

  const usModels = usOptions?.models_by_make[usVehicle.make] ?? [];
  const usTrims =
    usOptions?.trims_by_make_model[`${usVehicle.make} ${usVehicle.model}`] ?? [];

  const ruModels = ruOptions?.models_by_brand[ruVehicle.brand] ?? [ruVehicle.name];
  const ruBrandDisplay =
    ruOptions?.brands.find((b) => b.value === ruVehicle.brand)?.label ??
    ruVehicle.brand.toUpperCase();
  const ruModelOnly = ruVehicle.name
    .toLowerCase()
    .startsWith(ruVehicle.brand.toLowerCase())
    ? ruVehicle.name.slice(ruVehicle.brand.length).trim() || ruVehicle.name
    : ruVehicle.name;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8 lg:py-14">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl">
          <KineticHeadline
            registrationTag={
              isRussia
                ? "ПТС DOSSIER 03 · RUB SENSITIVITY CURVES (KM)"
                : "SPEC 03 · USD SENSITIVITY CURVES (MILES)"
            }
            lines={[
              isRussia
                ? "What-If depreciation (₽ · km)"
                : "What-If price curves ($ · mi)",
            ]}
            waitForPreloader
            className="font-display text-3xl font-black tracking-[-0.035em] text-ink sm:text-5xl"
          />
          <KineticSubheading delay={0.14} waitForPreloader>
            <p className="prose-measure mt-3 text-base leading-relaxed text-ink-muted">
              {isRussia
                ? "Hold one Russian-market vehicle constant and sweep odometer kilometers (km) or production year (1985–2025). Shaded bands show empirical 70% test-error calipers in RUB."
                : "Hold one USA vehicle constant and sweep odometer miles (mi) or model year (1995–2026). Shaded bands show empirical 70% test-error bounds in USD."}
            </p>
          </KineticSubheading>
        </div>

        <span className="font-mono-spec inline-flex w-fit items-center rounded-[2px] border border-frame bg-surface px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.07em] text-ink">
          {isRussia ? "RUSSIA MODEL · RUB · KM" : "USA MODEL · USD · MILES"}
        </span>
      </div>
      <BlueprintRule thickness="strong" mountImmediate className="mt-5" />

      {/* Controls */}
      <RevealUp mountImmediate delay={0.2}>
        <div className="mt-8 grid grid-cols-1 gap-4 rounded-[2px] border border-frame bg-surface p-4 sm:p-5 md:grid-cols-12">
          {isRussia ? (
            <>
              <div className="md:col-span-3">
                <DependentCombobox
                  id="wi-ru-brand"
                  label="Brand (Марка)"
                  value={ruVehicle.brand}
                  options={ruOptions?.brands ?? [{ value: "toyota", label: "Toyota" }]}
                  allowCustom={false}
                  onChange={(brand) => {
                    const nextName = ruOptions?.models_by_brand[brand]?.[0] ?? "";
                    const typ = ruOptions?.typical_specs_by_model[nextName];
                    setRuVehicle((prev) => ({
                      ...prev,
                      brand,
                      name: nextName,
                      ...(typ
                        ? {
                            engine_litres: typ.engine_litres,
                            horsepower: typ.horsepower,
                            fuel: typ.fuel,
                            transmission: typ.transmission,
                            drive: typ.drive,
                            steering: typ.steering,
                            body_type: typ.body_type,
                          }
                        : {}),
                    }));
                  }}
                />
              </div>
              <div className="md:col-span-3">
                <DependentCombobox
                  id="wi-ru-model"
                  label="Model (Модель)"
                  value={ruVehicle.name}
                  options={ruModels}
                  onChange={(name) => {
                    const typ = ruOptions?.typical_specs_by_model[name];
                    setRuVehicle((prev) => ({
                      ...prev,
                      name,
                      ...(typ
                        ? {
                            engine_litres: typ.engine_litres,
                            horsepower: typ.horsepower,
                            fuel: typ.fuel,
                            transmission: typ.transmission,
                            drive: typ.drive,
                            steering: typ.steering,
                            body_type: typ.body_type,
                          }
                        : {}),
                    }));
                  }}
                />
              </div>
              <div className="md:col-span-3">
                <DependentCombobox
                  id="wi-ru-region"
                  label="Region (Регион)"
                  value={ruVehicle.region ?? "Москва"}
                  options={ruOptions?.regions ?? ["Москва", "Новосибирская область", "Приморский край"]}
                  onChange={(region) => {
                    const city = ruOptions?.cities_by_region[region]?.[0] ?? region;
                    setRuVehicle((prev) => ({ ...prev, region, city }));
                  }}
                />
              </div>
            </>
          ) : (
            <>
              <div className="md:col-span-3">
                <DependentCombobox
                  id="wi-make"
                  label="Make"
                  value={usVehicle.make}
                  options={usOptions?.makes ?? []}
                  onChange={(make) =>
                    setUsVehicle((prev) => ({
                      ...prev,
                      make,
                      model: usOptions?.models_by_make[make]?.[0] ?? "",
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
                  value={usVehicle.model}
                  options={usModels}
                  onChange={(model) =>
                    setUsVehicle((prev) => ({ ...prev, model, trim: "", body_type: undefined }))
                  }
                />
              </div>
              <div className="md:col-span-3">
                <DependentCombobox
                  id="wi-trim"
                  label="Trim (optional)"
                  value={usVehicle.trim ?? ""}
                  options={usTrims}
                  placeholder="Any trim"
                  onChange={(trim) => setUsVehicle((prev) => ({ ...prev, trim }))}
                />
              </div>
            </>
          )}

          <div className="flex items-end md:col-span-3">
            <div className="grid w-full grid-cols-2 rounded-[2px] border border-hairline bg-subtle p-1">
              {(["distance", "year"] as const).map((mode) => {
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
                      vs. {mode === "distance" ? (isRussia ? "Kilometers" : "Miles") : "Year"}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Sliders */}
          <div className="border-t border-hairline pt-3 md:col-span-6">
            <div className="flex items-center justify-between">
              <label htmlFor="wi-distance-slider" className="sticker-label">
                Odometer ({isRussia ? "kilometers" : "miles"})
              </label>
              <span className="font-mono-spec text-sm font-semibold text-ink">
                {formatDistance(
                  isRussia ? ruVehicle.mileage_km : usVehicle.mileage_miles,
                  market
                )}
              </span>
            </div>
            {isRussia ? (
              <input
                id="wi-distance-slider"
                type="range"
                min={5000}
                max={350000}
                step={5000}
                value={Math.min(350000, Math.max(5000, ruVehicle.mileage_km))}
                onChange={(e) =>
                  setRuVehicle((prev) => ({ ...prev, mileage_km: Number(e.target.value) }))
                }
                className="sticker-slider"
              />
            ) : (
              <input
                id="wi-distance-slider"
                type="range"
                min={1000}
                max={250000}
                step={1000}
                value={Math.min(250000, Math.max(1000, usVehicle.mileage_miles))}
                onChange={(e) =>
                  setUsVehicle((prev) => ({
                    ...prev,
                    mileage_miles: Number(e.target.value),
                  }))
                }
                className="sticker-slider"
              />
            )}
          </div>

          <div className="border-t border-hairline pt-3 md:col-span-6">
            <div className="flex items-center justify-between">
              <label htmlFor="wi-year-slider" className="sticker-label">
                {isRussia ? "Production year" : "Model year (2000–2025)"}
              </label>
              <span className="font-mono-spec text-sm font-semibold text-ink">
                {isRussia ? ruVehicle.year : usVehicle.year}
              </span>
            </div>
            {isRussia ? (
              <input
                id="wi-year-slider"
                type="range"
                min={1985}
                max={2025}
                step={1}
                value={Math.min(2025, Math.max(1985, ruVehicle.year))}
                onChange={(e) =>
                  setRuVehicle((prev) => ({ ...prev, year: Number(e.target.value) }))
                }
                className="sticker-slider"
              />
            ) : (
              <input
                id="wi-year-slider"
                type="range"
                min={US_MIN_YEAR}
                max={US_MAX_YEAR}
                step={1}
                value={Math.min(US_MAX_YEAR, Math.max(US_MIN_YEAR, usVehicle.year))}
                onChange={(e) =>
                  setUsVehicle((prev) => ({ ...prev, year: Number(e.target.value) }))
                }
                className="sticker-slider"
              />
            )}
          </div>
        </div>
      </RevealUp>

      <WhatIfStage3D
        market={market}
        make={isRussia ? ruBrandDisplay : usVehicle.make}
        model={isRussia ? ruModelOnly : usVehicle.model}
        year={isRussia ? ruVehicle.year : usVehicle.year}
        distance={isRussia ? ruVehicle.mileage_km : usVehicle.mileage_miles}
        bodyType={isRussia ? ruVehicle.body_type : usVehicle.body_type}
        drive={isRussia ? ruVehicle.drive : usVehicle.drivetrain}
        steering={isRussia ? ruVehicle.steering : "левый"}
        points={points.map((p) => ({ x: p.x, price: p.price }))}
        basePrice={basePrice}
        vary={vary}
        hoveredPoint={hoveredPoint}
      />

      {/* Sticky live delta badge bar */}
      <div className="sticky top-16 z-20 mt-6 flex flex-wrap items-center justify-between gap-3 rounded-[2px] border-2 border-frame bg-surface/95 px-4 py-3 backdrop-blur-sm sm:px-5">
        <div className="min-w-0">
          <div className="sticker-label">
            {isRussia
              ? `${ruVehicle.year} ${ruVehicle.name} · ${ruVehicle.region ?? "Москва"}`
              : `${usVehicle.year} ${usVehicle.make} ${usVehicle.model}`}
          </div>
          <div className="mt-0.5">
            {basePrice !== null ? (
              <OdometerPrice
                value={basePrice}
                market={market}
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
              {sensitivity ? formatSignedMoney(sensitivity.perUnit, market) : "—"}
            </div>
            <div className="font-mono-spec text-[10px] text-ink-muted">
              {sensitivity ? sensitivity.unitLabel : "Calculating…"}
            </div>
          </div>

          <div className="hidden border-l border-hairline pl-4 text-right sm:block">
            <div className="sticker-label">Full-curve shift</div>
            <div className="font-mono-spec text-lg font-semibold text-ink">
              {sensitivity ? formatSignedMoney(sensitivity.totalDelta, market) : "—"}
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
            Estimated advertised price ({isRussia ? "₽ RUB" : "$ USD"}) vs.{" "}
            {vary === "distance"
              ? isRussia
                ? "kilometers (km)"
                : "mileage (miles)"
              : "production year"}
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
                data={points}
                margin={{ top: 12, right: 12, left: 4, bottom: 8 }}
                onMouseMove={(state) => {
                  const payload = state?.activePayload?.[0]?.payload as
                    | { x?: number; price?: number }
                    | undefined;
                  if (
                    payload &&
                    typeof payload.x === "number" &&
                    typeof payload.price === "number"
                  ) {
                    setHoveredPoint((prev) =>
                      prev && prev.x === payload.x
                        ? prev
                        : { x: payload.x!, price: payload.price! }
                    );
                  }
                }}
                onMouseLeave={() => setHoveredPoint(null)}
              >
                <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="2 2" />
                <XAxis
                  dataKey="x"
                  tickFormatter={(v) =>
                    vary === "distance"
                      ? `${Math.round(Number(v) / 1000)}k ${isRussia ? "km" : "mi"}`
                      : String(v)
                  }
                  stroke="var(--ink-secondary)"
                  fontSize={11}
                  minTickGap={26}
                  style={{ fontFamily: "var(--font-ibm-mono), monospace" }}
                />
                <YAxis
                  tickFormatter={(v) => formatMoneyCompact(Number(v), market)}
                  stroke="var(--ink-secondary)"
                  fontSize={11}
                  width={68}
                  style={{ fontFamily: "var(--font-ibm-mono), monospace" }}
                />
                <Tooltip
                  allowEscapeViewBox={{ x: false, y: true }}
                  wrapperStyle={{ maxWidth: "240px", pointerEvents: "none", zIndex: 20 }}
                  formatter={(val: unknown, name: string) => {
                    if (Array.isArray(val)) {
                      return [
                        `${formatMoney(Number(val[0]), market)}–${formatMoney(
                          Number(val[1]),
                          market
                        )}`,
                        "70% band",
                      ];
                    }
                    if (name === "price") {
                      return [formatMoney(Number(val), market), "Estimate"];
                    }
                    return [String(val), name];
                  }}
                  labelFormatter={(label) =>
                    vary === "distance"
                      ? formatDistance(Number(label), market)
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
                  dataKey="price"
                  stroke="var(--accent-primary)"
                  strokeWidth={2.5}
                  dot={{ r: 2.5, fill: "var(--accent-primary)" }}
                  activeDot={{ r: 5 }}
                  isAnimationActive={!reduced}
                />
                <ReferenceLine
                  x={baseValue}
                  stroke="var(--ink-primary)"
                  strokeDasharray="4 3"
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        )}
      </RevealUp>
    </div>
  );
}
