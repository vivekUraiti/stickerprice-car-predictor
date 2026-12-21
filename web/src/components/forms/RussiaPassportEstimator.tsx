"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Copy,
  MapPin,
  SlidersHorizontal,
  Wrench,
} from "lucide-react";
import { m, useReducedMotion } from "motion/react";
import { fetchRuOptions, postRuPredict } from "@/lib/api";
import { formatNumber } from "@/lib/format";
import {
  buildAbsoluteRuShareUrl,
  buildRuShareUrl,
  parseRuShareParams,
} from "@/lib/share";
import type {
  RuOptionsData,
  RuPredictRequest,
  RuPredictResponse,
} from "@/lib/types";
import { DependentCombobox } from "@/components/forms/DependentCombobox";
import { MobilePriceDock } from "@/components/layout/MobilePriceDock";
import { CarBlueprint2D } from "@/components/sticker/CarBlueprint2D";
import { OdometerPrice } from "@/components/sticker/OdometerPrice";
import { RangeBar } from "@/components/sticker/RangeBar";
import {
  BlueprintRule,
  KineticHeadline,
  KineticSubheading,
  RevealUp,
} from "@/components/motion";

const CarStage3D = dynamic(
  () => import("@/components/sticker/CarStage3D").then((mod) => mod.CarStage3D),
  {
    ssr: false,
    loading: () => (
      <CarBlueprint2D
        make="Toyota"
        model="Camry"
        bodyType="седан"
        year={2018}
        market="ru"
      />
    ),
  }
);

export const DEFAULT_RU_CAR: RuPredictRequest = {
  brand: "toyota",
  name: "Toyota Camry",
  year: 2018,
  mileage_km: 90000,
  engine_litres: 2.5,
  horsepower: 181,
  fuel: "бензин",
  transmission: "АКПП",
  drive: "передний",
  steering: "левый",
  body_type: "седан",
  color: "черный",
  trim: "",
  region: "Москва",
  city: "Москва",
  needs_repair: false,
};

interface RussiaPassportEstimatorProps {
  mode: "hero" | "full";
}

/**
 * Market 2: Russia — "Technical Spec Passport (ПТС Editorial)"
 * Visibly distinct wide horizontal dossier layout:
 * 1. Top full-width high-contrast ПТС Price & Telemetry Header Strip
 * 2. Modular Bento Spec Grid below (Controls Dossier + 2D Technical Blueprint & Telemetry Ledger)
 */
export function RussiaPassportEstimator({ mode }: RussiaPassportEstimatorProps) {
  const searchParams = useSearchParams();
  const reduced = useReducedMotion();
  const [options, setOptions] = useState<RuOptionsData | null>(null);
  const [vehicle, setVehicle] = useState<RuPredictRequest>(DEFAULT_RU_CAR);
  const [result, setResult] = useState<RuPredictResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const requestIdRef = useRef(0);

  const runEstimate = async (payload: RuPredictRequest) => {
    const reqId = ++requestIdRef.current;
    setLoading(true);
    setError(null);
    try {
      const res = await postRuPredict(payload);
      if (reqId !== requestIdRef.current) return;
      setResult(res);
    } catch (err) {
      if (reqId !== requestIdRef.current) return;
      setError(err instanceof Error ? err.message : "Could not calculate RUB estimate.");
      setResult(null);
    } finally {
      if (reqId === requestIdRef.current) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    let active = true;
    fetchRuOptions()
      .then((data) => {
        if (active) setOptions(data);
      })
      .catch(() => {});

    const parsed = parseRuShareParams(searchParams);
    const initial =
      Object.keys(parsed).length > 0
        ? { ...DEFAULT_RU_CAR, ...parsed }
        : DEFAULT_RU_CAR;
    setVehicle(initial);
    runEstimate(initial);

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const modelsForBrand = useMemo(
    () => options?.models_by_brand[vehicle.brand] ?? [vehicle.name],
    [options, vehicle.brand, vehicle.name]
  );

  const trimsForModel = useMemo(
    () => options?.trims_by_model[vehicle.name] ?? [],
    [options, vehicle.name]
  );

  const citiesForRegion = useMemo(
    () =>
      (vehicle.region ? options?.cities_by_region[vehicle.region] : undefined) ??
      (vehicle.city ? [vehicle.city] : ["Москва", "Новосибирск", "Санкт-Петербург", "Владивосток"]),
    [options, vehicle.region, vehicle.city]
  );

  const modelYearHint = options?.year_range_by_model[vehicle.name];

  const applyModelDefaults = (nextBrand: string, nextName: string) => {
    const typ = options?.typical_specs_by_model[nextName];
    const yrBounds = options?.year_range_by_model[nextName];
    let nextYear = vehicle.year;
    if (yrBounds) {
      nextYear = Math.max(yrBounds[0], Math.min(yrBounds[1], nextYear));
    }
    setVehicle((prev) => ({
      ...prev,
      brand: nextBrand,
      name: nextName,
      year: nextYear,
      trim: "",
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
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!vehicle.brand || !vehicle.name) {
      setError("Select both brand and model.");
      return;
    }
    if (vehicle.year < 1980 || vehicle.year > 2025) {
      setError("Production year must be between 1980 and 2025.");
      return;
    }
    if (vehicle.mileage_km < 100 || vehicle.mileage_km > 1_000_000) {
      setError("Odometer distance must be between 100 and 1,000,000 km.");
      return;
    }
    runEstimate(vehicle);
  };

  const handleCopyShare = async () => {
    const url = buildAbsoluteRuShareUrl("/estimate", vehicle);
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {}
  };

  const brandDisplay =
    options?.brands.find((b) => b.value === vehicle.brand)?.label ??
    vehicle.brand.toUpperCase();
  const modelOnly = vehicle.name.toLowerCase().startsWith(vehicle.brand.toLowerCase())
    ? vehicle.name.slice(vehicle.brand.length).trim() || vehicle.name
    : vehicle.name;

  const kmPerYear = Math.round(
    vehicle.mileage_km / (Math.max(0, 2025 - vehicle.year) + 1)
  );

  return (
    <section className="border-b border-hairline bg-canvas">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-11 lg:px-8 lg:py-14">
        {/* Editorial title & registration header */}
        <div className="flex flex-col gap-4 pb-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <KineticHeadline
              registrationTag={
                mode === "hero"
                  ? "ПТС DOSSIER 01 · DROM.RU RUSSIA (2007–2025)"
                  : "ПТС DOSSIER 02 · FULL TECHNICAL SPEC PASSPORT"
              }
              lines={
                mode === "hero"
                  ? ["Russian used-car prices,", "calibrated as a technical", "spec passport."]
                  : ["ПТС Technical Spec Passport"]
              }
              accentRuleLineIndex={mode === "hero" ? 2 : 0}
              waitForPreloader
              className={
                mode === "hero"
                  ? "font-display text-[2.1rem] font-black leading-[1.03] tracking-[-0.035em] text-ink sm:text-5xl"
                  : "font-display text-3xl font-black tracking-[-0.035em] text-ink sm:text-5xl"
              }
            />
            <KineticSubheading delay={0.14} waitForPreloader>
              <p className="prose-measure mt-3 text-base leading-relaxed text-ink-muted">
                Estimate mid-2025 advertised rouble (<code className="font-mono-spec">₽ RUB</code>)
                prices from a 2,000-tree LightGBM model trained on Drom.ru listings across{" "}
                <span className="font-mono-spec font-semibold text-ink">110 regions</span>,
                left- &amp; right-hand steering, and kilometer (<code className="font-mono-spec">km</code>)
                odometer profiles.
              </p>
            </KineticSubheading>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono-spec inline-flex items-center rounded-[2px] bg-signal px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.09em] text-signal-ink">
              ADVERTISED ONLY · RUSSIA MARKET · RUB
            </span>
            <span className="font-mono-spec inline-flex items-center gap-1.5 rounded-[2px] border border-frame bg-surface px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.07em] text-ink">
              <MapPin className="h-3 w-3 text-accent-text" aria-hidden="true" />
              {vehicle.region || "Москва"}
              {vehicle.city && vehicle.city !== vehicle.region ? ` · ${vehicle.city}` : ""}
            </span>
          </div>
        </div>

        {/* ================================================================
            1. WIDE HORIZONTAL ПТС PRICE & TELEMETRY HEADER STRIP
            ================================================================ */}
        <div
          id="ru-passport-header"
          aria-label="Russian technical spec passport estimate"
          className="passport-frame overflow-hidden"
        >
          {/* Top Cobalt / Graphite Dossier Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-frame bg-[#0F131A] px-4 py-2.5 text-[#F3F5F9] sm:px-6">
            <div className="flex flex-wrap items-center gap-2.5 font-mono-spec text-[11px] font-semibold uppercase tracking-[0.09em]">
              <span className="inline-block h-2 w-2 rounded-[1px] bg-[#1D4ED8]" aria-hidden="true" />
              <span>ПАСПОРТ ТС · TELEMETRY DOSSIER</span>
              <span className="text-[#9BA5B7]">|</span>
              <span className="text-[#9BA5B7]">BENCHMARK 2025-06-01</span>
            </div>
            <div className="flex items-center gap-2 font-mono-spec text-[10px] uppercase tracking-[0.08em]">
              <span
                className={`rounded-[2px] px-2 py-0.5 font-bold ${
                  vehicle.steering?.startsWith("прав")
                    ? "bg-[#D97706] text-white"
                    : "bg-[#1D4ED8] text-[#F7F6F2]"
                }`}
              >
                {vehicle.steering?.startsWith("прав") ? "ПРАВЫЙ РУЛЬ · RHD" : "ЛЕВЫЙ РУЛЬ · LHD"}
              </span>
              {vehicle.needs_repair && (
                <span className="rounded-[2px] bg-[#C8331F] px-2 py-0.5 font-bold text-white">
                  ТРЕБУЕТСЯ РЕМОНТ
                </span>
              )}
            </div>
          </div>

          {/* Wide Horizontal Split: Vehicle Telemetry Left + RUB Odometer & Caliper Right */}
          <div className="grid grid-cols-1 divide-y divide-hairline lg:grid-cols-12 lg:divide-x lg:divide-y-0">
            {/* Left 5 cols: Vehicle Identity & Key Spec Chips */}
            <div className="flex flex-col justify-between gap-4 p-4 sm:p-6 lg:col-span-5">
              <div>
                <div className="sticker-label">Vehicle Specification · Автомобиль</div>
                <div className="font-display mt-1 text-2xl font-black leading-tight tracking-[-0.03em] text-ink sm:text-3xl">
                  {vehicle.year} {vehicle.name}
                </div>
                {vehicle.trim && (
                  <div className="font-mono-spec mt-1 text-xs font-medium text-accent-text">
                    Trim: {vehicle.trim}
                  </div>
                )}
              </div>

              <dl className="grid grid-cols-2 gap-2.5 border-t border-hairline pt-3 font-mono-spec text-xs sm:grid-cols-4 lg:grid-cols-2">
                <div>
                  <dt className="text-[10px] uppercase text-ink-muted">Odometer</dt>
                  <dd className="mt-0.5 font-semibold text-ink">
                    {formatNumber(vehicle.mileage_km)} km
                  </dd>
                </div>
                <div>
                  <dt className="text-[10px] uppercase text-ink-muted">Engine / HP</dt>
                  <dd className="mt-0.5 font-semibold text-ink">
                    {vehicle.engine_litres ? `${vehicle.engine_litres} L` : "typ."} ·{" "}
                    {vehicle.horsepower ? `${vehicle.horsepower} hp` : "typ."}
                  </dd>
                </div>
                <div>
                  <dt className="text-[10px] uppercase text-ink-muted">Powertrain</dt>
                  <dd className="mt-0.5 truncate font-semibold text-ink">
                    {[vehicle.fuel, vehicle.transmission, vehicle.drive]
                      .filter(Boolean)
                      .join(" · ") || "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-[10px] uppercase text-ink-muted">Region</dt>
                  <dd className="mt-0.5 truncate font-semibold text-ink">
                    {vehicle.city || vehicle.region || "Москва"}
                  </dd>
                </div>
              </dl>
            </div>

            {/* Right 7 cols: Odometer RUB Estimate + Horizontal 70% Caliper Bar */}
            <div className="flex flex-col justify-between gap-4 bg-subtle/45 p-4 sm:p-6 lg:col-span-7">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="sticker-label">
                    Estimated Advertised Price (Mid-2025 · RUB)
                  </div>
                  {error ? (
                    <p role="alert" className="mt-2 text-sm font-semibold text-danger">
                      {error}
                    </p>
                  ) : loading ? (
                    <div className="mt-2 h-11 w-56 animate-pulse rounded-[2px] bg-hairline" />
                  ) : result ? (
                    <div className="mt-1.5">
                      <OdometerPrice
                        value={result.estimated_price_rub}
                        market="ru"
                        className="text-3xl font-black tracking-[-0.035em] text-ink sm:text-5xl"
                      />
                    </div>
                  ) : null}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {result && (
                    <span className="font-mono-spec rounded-[2px] border border-frame bg-surface px-2.5 py-1 text-[11px] font-semibold text-ink">
                      {result.price_band}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={handleCopyShare}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-[2px] border border-frame bg-surface px-3 font-mono-spec text-[11px] font-semibold uppercase text-ink transition-colors hover:bg-subtle"
                  >
                    {copied ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-accent-text" aria-hidden="true" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        Share ПТС
                      </>
                    )}
                  </button>
                  <Link
                    href={buildRuShareUrl("/what-if", vehicle)}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-[2px] bg-accent px-3 font-mono-spec text-[11px] font-semibold uppercase text-accent-ink transition-opacity hover:opacity-90"
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                    km Curve
                  </Link>
                </div>
              </div>

              {result && !loading && (
                <RangeBar
                  estimate={result.estimated_price_rub}
                  low={result.range_low_rub}
                  high={result.range_high_rub}
                  coveragePct={result.range_coverage_pct}
                  market="ru"
                />
              )}
            </div>
          </div>
        </div>

        {/* ================================================================
            2. MODULAR BENTO SPEC GRID (Controls Dossier + 2D Blueprint Card)
            ================================================================ */}
        <div
          id="ru-passport-controls"
          className="mt-6 grid grid-cols-1 items-start gap-6 lg:grid-cols-12"
        >
          {/* Bento Cell A: Interactive Russian Spec Controls (7 cols) */}
          <RevealUp mountImmediate delay={0.14} className="lg:col-span-7">
            <form
              onSubmit={handleSubmit}
              className="passport-frame space-y-5 p-4 sm:p-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline pb-3">
                <span className="font-mono-spec text-xs font-bold uppercase tracking-[0.08em] text-ink">
                  01 · ПТС Vehicle &amp; Powertrain Parameters
                </span>
                {modelYearHint && (
                  <span className="font-mono-spec text-[11px] text-ink-muted">
                    Dataset years for model: {modelYearHint[0]}–{modelYearHint[1]}
                  </span>
                )}
              </div>

              {/* Row 1: Brand, Model, Year, Kilometers */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <DependentCombobox
                  id="ru-brand"
                  label="Brand (Марка)"
                  value={vehicle.brand}
                  options={options?.brands ?? [{ value: "toyota", label: "Toyota" }]}
                  allowCustom={false}
                  onChange={(nextBrand) => {
                    const firstModel = options?.models_by_brand[nextBrand]?.[0] ?? "";
                    applyModelDefaults(nextBrand, firstModel);
                  }}
                />
                <DependentCombobox
                  id="ru-name"
                  label="Model (Модель)"
                  value={vehicle.name}
                  options={modelsForBrand}
                  placeholder="Select model..."
                  onChange={(nextName) => applyModelDefaults(vehicle.brand, nextName)}
                />
                <div className="space-y-1.5">
                  <label htmlFor="ru-year" className="sticker-label block">
                    Production Year (1980–2025)
                  </label>
                  <input
                    id="ru-year"
                    type="number"
                    inputMode="numeric"
                    min={1980}
                    max={2025}
                    required
                    value={vehicle.year || ""}
                    onChange={(e) =>
                      setVehicle((prev) => ({ ...prev, year: Number(e.target.value) }))
                    }
                    className="font-mono-spec h-11 w-full rounded-[2px] border border-hairline bg-surface px-3 text-base font-medium text-ink hover:border-frame sm:text-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="ru-km" className="sticker-label block">
                    Odometer (km · 100–1,000,000)
                  </label>
                  <input
                    id="ru-km"
                    type="number"
                    inputMode="numeric"
                    min={100}
                    max={1000000}
                    step={1}
                    required
                    value={vehicle.mileage_km || ""}
                    onChange={(e) =>
                      setVehicle((prev) => ({
                        ...prev,
                        mileage_km: Number(e.target.value),
                      }))
                    }
                    className="font-mono-spec h-11 w-full rounded-[2px] border border-hairline bg-surface px-3 text-base font-medium text-ink hover:border-frame sm:text-sm"
                  />
                </div>
              </div>

              {/* Row 2: Engine litres, Horsepower, Fuel, Transmission */}
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <div className="space-y-1.5">
                  <label htmlFor="ru-litres" className="sticker-label block">
                    Engine (L)
                  </label>
                  <input
                    id="ru-litres"
                    type="number"
                    inputMode="decimal"
                    step="0.1"
                    min={0.5}
                    max={9.0}
                    value={vehicle.engine_litres ?? ""}
                    onChange={(e) =>
                      setVehicle((prev) => ({
                        ...prev,
                        engine_litres: e.target.value ? Number(e.target.value) : null,
                      }))
                    }
                    className="font-mono-spec h-11 w-full rounded-[2px] border border-hairline bg-surface px-3 text-base font-medium text-ink hover:border-frame sm:text-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="ru-hp" className="sticker-label block">
                    Power (hp / л.с.)
                  </label>
                  <input
                    id="ru-hp"
                    type="number"
                    inputMode="numeric"
                    min={20}
                    max={1500}
                    value={vehicle.horsepower ?? ""}
                    onChange={(e) =>
                      setVehicle((prev) => ({
                        ...prev,
                        horsepower: e.target.value ? Number(e.target.value) : null,
                      }))
                    }
                    className="font-mono-spec h-11 w-full rounded-[2px] border border-hairline bg-surface px-3 text-base font-medium text-ink hover:border-frame sm:text-sm"
                  />
                </div>
                <div className="col-span-2 sm:col-span-2">
                  <DependentCombobox
                    id="ru-fuel"
                    label="Fuel (Топливо)"
                    value={vehicle.fuel ?? "бензин"}
                    options={
                      options?.fuels ?? [
                        { value: "бензин", label: "Petrol (бензин)" },
                        { value: "дизель", label: "Diesel (дизель)" },
                        { value: "гибрид", label: "Hybrid (гибрид)" },
                        { value: "электро", label: "Electric (электро)" },
                      ]
                    }
                    allowCustom={false}
                    onChange={(fuel) => setVehicle((prev) => ({ ...prev, fuel }))}
                  />
                </div>
              </div>

              {/* Row 3: Transmission, Drive, Steering, Body Type */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <DependentCombobox
                  id="ru-trans"
                  label="Gearbox (КПП)"
                  value={vehicle.transmission ?? "АКПП"}
                  options={
                    options?.transmissions ?? [
                      { value: "АКПП", label: "Automatic (АКПП)" },
                      { value: "МКПП", label: "Manual (МКПП)" },
                      { value: "CVT", label: "Variator (CVT)" },
                      { value: "РКПП", label: "Robotic (РКПП)" },
                    ]
                  }
                  allowCustom={false}
                  onChange={(transmission) =>
                    setVehicle((prev) => ({ ...prev, transmission }))
                  }
                />
                <DependentCombobox
                  id="ru-drive"
                  label="Drive (Привод)"
                  value={vehicle.drive ?? "передний"}
                  options={
                    options?.drives ?? [
                      { value: "передний", label: "FWD (передний)" },
                      { value: "4WD", label: "4WD / AWD" },
                      { value: "задний", label: "RWD (задний)" },
                    ]
                  }
                  allowCustom={false}
                  onChange={(drive) => setVehicle((prev) => ({ ...prev, drive }))}
                />
                <DependentCombobox
                  id="ru-steering"
                  label="Steering (Руль)"
                  value={vehicle.steering ?? "левый"}
                  options={
                    options?.steerings ?? [
                      { value: "левый", label: "Left-Hand (левый)" },
                      { value: "правый", label: "Right-Hand (правый)" },
                    ]
                  }
                  allowCustom={false}
                  onChange={(steering) => setVehicle((prev) => ({ ...prev, steering }))}
                />
                <DependentCombobox
                  id="ru-body"
                  label="Body (Кузов)"
                  value={vehicle.body_type ?? "седан"}
                  options={
                    options?.body_types ?? [
                      { value: "седан", label: "Sedan (седан)" },
                      { value: "джип/suv 5 дв.", label: "SUV 5-door" },
                      { value: "хэтчбек 5 дв.", label: "Hatchback 5-door" },
                      { value: "универсал", label: "Wagon (универсал)" },
                    ]
                  }
                  allowCustom={false}
                  onChange={(body_type) => setVehicle((prev) => ({ ...prev, body_type }))}
                />
              </div>

              {/* Row 4: Region, City, and Optional Trim / Color / Repair */}
              <div className="grid grid-cols-1 gap-4 border-t border-hairline pt-4 sm:grid-cols-2">
                <DependentCombobox
                  id="ru-region"
                  label="Region (Регион · 110)"
                  value={vehicle.region ?? "Москва"}
                  options={options?.regions ?? ["Москва", "Новосибирская область", "Санкт-Петербург", "Приморский край"]}
                  onChange={(region) => {
                    const defaultCity =
                      options?.cities_by_region[region]?.[0] ?? region;
                    setVehicle((prev) => ({ ...prev, region, city: defaultCity }));
                  }}
                />
                <DependentCombobox
                  id="ru-city"
                  label="City (Город)"
                  value={vehicle.city ?? "Москва"}
                  options={citiesForRegion}
                  onChange={(city) => setVehicle((prev) => ({ ...prev, city }))}
                />

                {(mode === "full" || trimsForModel.length > 0) && (
                  <DependentCombobox
                    id="ru-trim"
                    label="Configuration / Trim (Комплектация)"
                    value={vehicle.trim ?? ""}
                    options={trimsForModel}
                    placeholder="Optional (defaults to '?')"
                    onChange={(trim) => setVehicle((prev) => ({ ...prev, trim }))}
                  />
                )}

                {mode === "full" && (
                  <DependentCombobox
                    id="ru-color"
                    label="Color (Цвет)"
                    value={vehicle.color ?? "черный"}
                    options={
                      options?.colors ?? [
                        { value: "черный", label: "Black (черный)" },
                        { value: "белый", label: "White (белый)" },
                        { value: "серый", label: "Grey (серый)" },
                      ]
                    }
                    allowCustom={false}
                    onChange={(color) => setVehicle((prev) => ({ ...prev, color }))}
                  />
                )}
              </div>

              {/* Inspection condition toggle + Submit CTA */}
              <div className="flex flex-col gap-3 border-t border-hairline pt-4 sm:flex-row sm:items-center sm:justify-between">
                <button
                  type="button"
                  role="switch"
                  aria-checked={Boolean(vehicle.needs_repair)}
                  onClick={() =>
                    setVehicle((prev) => {
                      const next = { ...prev, needs_repair: !prev.needs_repair };
                      runEstimate(next);
                      return next;
                    })
                  }
                  className={`inline-flex min-h-11 items-center gap-2.5 rounded-[2px] border px-3.5 text-xs font-semibold transition-colors ${
                    vehicle.needs_repair
                      ? "border-danger bg-danger/10 text-danger"
                      : "border-hairline bg-subtle text-ink-muted hover:border-frame hover:text-ink"
                  }`}
                >
                  <Wrench className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    Needs repair (&ldquo;требуется ремонт&rdquo;):{" "}
                    <strong>{vehicle.needs_repair ? "YES" : "NO"}</strong>
                  </span>
                </button>

                <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
                  <m.button
                    type="submit"
                    disabled={loading}
                    whileTap={reduced ? undefined : { scale: 0.97 }}
                    className="inline-flex min-h-11 items-center justify-center gap-2 rounded-[2px] bg-accent px-5 text-sm font-semibold text-accent-ink transition-opacity hover:opacity-90 disabled:opacity-60"
                  >
                    {loading ? "Calculating RUB…" : "Calculate ПТС Estimate (₽)"}
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </m.button>
                  {mode === "hero" && (
                    <Link
                      href={buildRuShareUrl("/estimate", vehicle)}
                      className="inline-flex min-h-11 items-center justify-center rounded-[2px] border border-frame bg-surface px-4 text-xs font-semibold uppercase tracking-[0.06em] text-ink hover:bg-subtle"
                    >
                      Full ПТС Dossier
                    </Link>
                  )}
                </div>
              </div>

              {/* Grounded Russian presets */}
              {options?.popular_presets && options.popular_presets.length > 0 && (
                <div className="border-t border-hairline pt-3.5">
                  <div className="sticker-label mb-2">Russian Market Examples:</div>
                  <div className="flex flex-wrap gap-2">
                    {options.popular_presets.map((preset) => (
                      <m.button
                        key={preset.label}
                        type="button"
                        whileTap={reduced ? undefined : { scale: 0.97 }}
                        onClick={() => {
                          const next: RuPredictRequest = {
                            brand: preset.brand,
                            name: preset.name,
                            year: preset.year,
                            mileage_km: preset.mileage_km,
                            engine_litres: preset.engine_litres,
                            horsepower: preset.horsepower,
                            fuel: preset.fuel,
                            transmission: preset.transmission,
                            drive: preset.drive,
                            steering: preset.steering,
                            body_type: preset.body_type,
                            color: preset.color,
                            region: preset.region,
                            city: preset.city,
                            needs_repair: Boolean(preset.needs_repair),
                          };
                          setVehicle(next);
                          runEstimate(next);
                        }}
                        className="min-h-9 rounded-[2px] border border-hairline bg-subtle px-2.5 py-1 text-left text-xs font-medium text-ink transition-colors hover:border-frame"
                      >
                        {preset.label}
                      </m.button>
                    ))}
                  </div>
                </div>
              )}
            </form>
          </RevealUp>

          {/* Bento Cell B: 2D Technical Blueprint Card + Real Photo Toggle + ПТС Telemetry Ledger (5 cols) */}
          <RevealUp mountImmediate delay={0.22} className="space-y-5 lg:col-span-5">
            <div className="passport-frame p-4 sm:p-5">
              <div className="mb-3 flex items-center justify-between">
                <span className="font-mono-spec text-xs font-bold uppercase tracking-[0.08em] text-ink">
                  02 · Technical Blueprint &amp; Photo Stage
                </span>
                <span className="font-mono-spec text-[10px] uppercase text-accent-text">
                  60 FPS Vector / Photo
                </span>
              </div>

              <CarStage3D
                vehicle={{
                  make: brandDisplay,
                  model: modelOnly,
                  year: vehicle.year,
                  mileage_miles: Math.round(vehicle.mileage_km * 0.621371),
                  body_type: vehicle.body_type ?? "седан",
                  drive: vehicle.drive,
                  steering: vehicle.steering,
                  needs_repair: vehicle.needs_repair,
                }}
                result={
                  result
                    ? {
                        label: result.label,
                        estimated_price_exact: result.estimated_price_exact,
                      }
                    : null
                }
                loading={loading}
                preferExplicitBodyType
                compact
                default2D
                marketOverride="ru"
              />
            </div>

            {/* ПТС Telemetry Dossier Ledger */}
            <div className="passport-frame overflow-hidden">
              <div className="border-b border-hairline bg-subtle px-4 py-2.5 font-mono-spec text-[11px] font-bold uppercase tracking-[0.08em] text-ink">
                03 · Derived 23-Feature Model Signals
              </div>
              <dl className="divide-y divide-hairline font-mono-spec text-xs">
                <div className="flex items-center justify-between px-4 py-2.5">
                  <dt className="text-ink-muted">name_year (88.3% split gain)</dt>
                  <dd className="font-semibold text-ink">
                    {vehicle.name} {vehicle.year}
                  </dd>
                </div>
                <div className="flex items-center justify-between px-4 py-2.5">
                  <dt className="text-ink-muted">vehicle_age at 2025-06-01</dt>
                  <dd className="font-semibold text-ink">
                    {Math.max(0, 2025 - vehicle.year)} yrs
                  </dd>
                </div>
                <div className="flex items-center justify-between px-4 py-2.5">
                  <dt className="text-ink-muted">km_per_year intensity</dt>
                  <dd className="font-semibold text-ink">
                    {formatNumber(kmPerYear)} km/yr
                  </dd>
                </div>
                <div className="flex items-center justify-between px-4 py-2.5">
                  <dt className="text-ink-muted">main_trim key</dt>
                  <dd className="max-w-[210px] truncate font-semibold text-ink">
                    {vehicle.name} {vehicle.trim?.trim() ? vehicle.trim.slice(0, 40) : "?"}
                  </dd>
                </div>
                <div className="flex items-center justify-between px-4 py-2.5">
                  <dt className="text-ink-muted">needs_repair flag</dt>
                  <dd
                    className={`font-semibold ${
                      vehicle.needs_repair ? "text-danger" : "text-accent-text"
                    }`}
                  >
                    {vehicle.needs_repair ? "1 (ремонт)" : "0 (standard)"}
                  </dd>
                </div>
              </dl>
              {result?.accuracy_note && (
                <div className="flex items-start gap-2 border-t border-hairline bg-subtle/50 px-4 py-3 text-xs leading-relaxed text-ink-muted">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-signal" aria-hidden="true" />
                  <span>{result.accuracy_note}</span>
                </div>
              )}
            </div>
          </RevealUp>
        </div>

        <BlueprintRule className="mt-8" />
      </div>

      {/* Mobile Floating Thumb-Zone Sticky Price Dock */}
      <MobilePriceDock
        vehicleLabel={`${vehicle.year} ${vehicle.name}`}
        price={result?.estimated_price_rub ?? null}
        low={result?.range_low_rub ?? null}
        high={result?.range_high_rub ?? null}
        loading={loading}
        sentinelId="ru-passport-header"
        formAnchorId="ru-passport-controls"
      />
    </section>
  );
}
