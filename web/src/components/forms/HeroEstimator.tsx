"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { m, useReducedMotion } from "motion/react";
import { fetchOptions, postPredict } from "@/lib/api";
import { formatUsd } from "@/lib/format";
import { US_MAX_YEAR, US_MIN_YEAR, US_MODEL_YEARS } from "@/lib/schemas";
import { buildShareUrl } from "@/lib/share";
import type { OptionsData, PredictRequest, PredictResponse } from "@/lib/types";
import { DependentCombobox } from "@/components/forms/DependentCombobox";
import { CarOutlineSvg } from "@/components/sticker/CarOutlineSvg";
import { OdometerPrice } from "@/components/sticker/OdometerPrice";
import { MobilePriceDock } from "@/components/layout/MobilePriceDock";
import { WindowSticker } from "@/components/sticker/WindowSticker";
import {
  KineticHeadline,
  KineticSubheading,
  ParallaxTick,
  RevealUp,
} from "@/components/motion";

const CarStage3D = dynamic(
  () => import("@/components/sticker/CarStage3D").then((mod) => mod.CarStage3D),
  {
    ssr: false,
    loading: () => <CarOutlineSvg className="w-full max-w-xl text-ink" />,
  }
);

const DEFAULT_CAR: PredictRequest = {
  make: "Toyota",
  model: "Camry",
  trim: "SE",
  year: 2021,
  mileage_miles: 45000,
  fuel: "Gasoline",
  transmission: "Automatic",
  drivetrain: "Front-wheel Drive",
  body_type: "Sedan",
};

export function HeroEstimator() {
  const reduced = useReducedMotion();
  const [options, setOptions] = useState<OptionsData | null>(null);
  const [vehicle, setVehicle] = useState<PredictRequest>(DEFAULT_CAR);
  const [result, setResult] = useState<PredictResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const requestIdRef = useRef(0);

  useEffect(() => {
    let active = true;
    fetchOptions()
      .then((data) => {
        if (active) setOptions(data);
      })
      .catch(() => {
        // Fallback allows manual input even while API wakes up
      });
    return () => {
      active = false;
    };
  }, []);

  const runEstimate = async (payload: PredictRequest) => {
    const reqId = ++requestIdRef.current;
    setLoading(true);
    setError(null);
    try {
      const res = await postPredict(payload);
      if (reqId !== requestIdRef.current) return;
      setResult(res);
    } catch (err) {
      if (reqId !== requestIdRef.current) return;
      setError(err instanceof Error ? err.message : "Could not calculate estimate.");
      setResult(null);
    } finally {
      if (reqId === requestIdRef.current) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    runEstimate(DEFAULT_CAR);
  }, []);

  const models = options?.models_by_make[vehicle.make] ?? [];
  const trims = options?.trims_by_make_model[`${vehicle.make} ${vehicle.model}`] ?? [];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!vehicle.make || !vehicle.model) {
      setError("Enter both make and model.");
      return;
    }
    if (vehicle.year < US_MIN_YEAR || vehicle.year > US_MAX_YEAR) {
      setError("Model year must be between 2000 and 2025.");
      return;
    }
    if (vehicle.mileage_miles < 1 || vehicle.mileage_miles > 400_000) {
      setError("Mileage must be between 1 and 400,000 miles.");
      return;
    }
    runEstimate(vehicle);
  };

  return (
    <section className="border-b border-hairline bg-canvas">
      <div className="mx-auto grid max-w-7xl grid-cols-1 items-start gap-8 px-4 py-8 sm:px-6 sm:py-12 lg:grid-cols-12 lg:gap-12 lg:px-8 lg:py-16">
        {/* Left column: headline, blueprint, mobile live strip, quick form */}
        <div className="space-y-6 sm:space-y-7 lg:col-span-7">
          <KineticHeadline
            registrationTag="SPEC 01 · CARS.COM USA"
            lines={[
              "Used car advertised",
              "prices, printed like a",
              "window sticker.",
            ]}
            accentRuleLineIndex={2}
            waitForPreloader
            className="font-display text-[2.2rem] font-black leading-[1.02] tracking-[-0.035em] text-ink sm:text-5xl lg:text-6xl"
          />

          <KineticSubheading delay={0.18} waitForPreloader>
            <p className="prose-measure text-base leading-relaxed text-ink-muted sm:text-lg">
              Estimate what a used car in the USA is typically listed for online
              in under 30 seconds. Every figure comes directly from a
              gradient-boosting model evaluated on real Cars.com listings, with
              empirical error bands instead of fake precision.
            </p>
          </KineticSubheading>

          <CarStage3D
            vehicle={vehicle}
            result={result}
            loading={loading}
            className="w-full"
          />

          {/* Mobile compact live readout so phone users see the price immediately */}
          <div
            id="us-hero-price-strip"
            aria-live="polite"
            className="flex flex-wrap items-center justify-between gap-3 rounded-[2px] border-2 border-frame bg-surface px-4 py-3 lg:hidden"
          >
            <div>
              <div className="sticker-label">Est. Advertised Price</div>
              {error ? (
                <p className="mt-1 text-xs font-medium text-danger">{error}</p>
              ) : loading ? (
                <div className="mt-1 h-7 w-28 animate-pulse rounded-[2px] bg-hairline" />
              ) : result ? (
                <div className="mt-1">
                  <OdometerPrice
                    value={result.estimated_price_usd}
                    className="text-2xl font-black text-ink"
                  />
                </div>
              ) : (
                <span className="text-sm text-ink-muted">Ready</span>
              )}
            </div>
            {result && !loading && (
              <div className="text-right">
                <div className="font-mono-spec text-[11px] font-medium text-ink-muted">
                  {result.range_coverage_pct}% band
                </div>
                <div className="font-mono-spec text-xs font-semibold text-ink">
                  {formatUsd(result.range_low_usd)} – {formatUsd(result.range_high_usd)}
                </div>
              </div>
            )}
          </div>

          {/* Immediately interactive mini estimator */}
          <RevealUp mountImmediate delay={0.28}>
          <form
            id="us-hero-form"
            onSubmit={handleSubmit}
            className="rounded-[2px] border border-frame bg-surface p-4 sm:p-5"
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <DependentCombobox
                id="hero-make"
                label="Make"
                value={vehicle.make}
                options={options?.makes ?? []}
                placeholder="e.g. Toyota"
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
              <DependentCombobox
                id="hero-model"
                label="Model"
                value={vehicle.model}
                options={models}
                placeholder="e.g. Camry"
                onChange={(model) =>
                  setVehicle((prev) => ({
                    ...prev,
                    model,
                    trim: "",
                    body_type: undefined,
                  }))
                }
              />
              <div className="space-y-1.5">
                <DependentCombobox
                  id="hero-year"
                  label="Model Year (2000–2025)"
                  value={vehicle.year ? String(vehicle.year) : ""}
                  options={US_MODEL_YEARS}
                  placeholder="Select year (2000–2025)"
                  allowCustom={false}
                  onChange={(year) =>
                    setVehicle((prev) => ({
                      ...prev,
                      year: Number(year),
                    }))
                  }
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="hero-mileage" className="sticker-label block">
                  Mileage (mi)
                </label>
                <input
                  id="hero-mileage"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={400000}
                  required
                  value={vehicle.mileage_miles || ""}
                  onChange={(e) =>
                    setVehicle((prev) => ({
                      ...prev,
                      mileage_miles: Number(e.target.value),
                    }))
                  }
                  className="font-mono-spec h-11 w-full rounded-[2px] border border-hairline bg-surface px-3 text-base font-medium text-ink hover:border-frame sm:text-sm"
                />
              </div>
            </div>

            <p className="mt-3 rounded-[2px] border border-hairline bg-subtle/70 px-3 py-2 text-xs leading-relaxed text-ink-muted">
              <strong className="font-semibold text-ink">Model year filter: 2000–2025.</strong>{" "}
              Selections are limited to this range to match the preprocessed Cars.com training data and keep price estimates reliable.
            </p>

            {trims.length > 0 && (
              <div className="mt-4 sm:max-w-xs">
                <DependentCombobox
                  id="hero-trim"
                  label="Trim (optional)"
                  value={vehicle.trim ?? ""}
                  options={trims}
                  placeholder="Any trim"
                  onChange={(trim) => setVehicle((prev) => ({ ...prev, trim }))}
                />
              </div>
            )}

            <div className="mt-5 flex flex-col gap-2.5 border-t border-hairline pt-4 sm:flex-row sm:flex-wrap sm:items-center">
              <m.button
                type="submit"
                disabled={loading}
                whileTap={reduced ? undefined : { scale: 0.97 }}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-[2px] bg-accent px-5 text-sm font-semibold text-accent-ink transition-opacity hover:opacity-90 disabled:opacity-60"
              >
                {loading ? "Calculating…" : "Get sticker price"}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </m.button>

              <m.div whileTap={reduced ? undefined : { scale: 0.97 }}>
                <Link
                  href={buildShareUrl("/estimate", vehicle)}
                  className="inline-flex min-h-11 w-full items-center justify-center rounded-[2px] border border-frame bg-surface px-4 text-sm font-semibold text-ink transition-colors hover:bg-subtle sm:w-auto"
                >
                  Add MSRP / VIN details
                </Link>
              </m.div>
            </div>

            {options?.popular_presets && options.popular_presets.length > 0 && (
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <ParallaxTick range={4} className="mr-1">
                  <span className="sticker-label">Examples:</span>
                </ParallaxTick>
                {options.popular_presets.slice(0, 4).map((preset) => (
                  <m.button
                    key={preset.label}
                    type="button"
                    whileTap={reduced ? undefined : { scale: 0.96 }}
                    onClick={() => {
                      const next: PredictRequest = {
                        make: preset.make,
                        model: preset.model,
                        trim: preset.trim,
                        year: preset.year,
                        mileage_miles: preset.mileage_miles,
                        fuel: preset.fuel,
                        transmission: preset.transmission,
                        drivetrain: preset.drivetrain,
                        body_type: preset.body_type,
                      };
                      setVehicle(next);
                      runEstimate(next);
                    }}
                    className="min-h-11 rounded-[2px] border border-hairline bg-subtle px-3 text-xs font-medium text-ink transition-colors hover:border-frame sm:min-h-9"
                  >
                    {preset.label}
                  </m.button>
                ))}
              </div>
            )}
          </form>
          </RevealUp>
        </div>

        {/* Right column: full Monroney window sticker */}
        <div className="lg:col-span-5 lg:sticky lg:top-24">
          <WindowSticker
            vehicle={vehicle}
            result={result}
            loading={loading}
            error={error}
            compact
          />
        </div>
      </div>
      <MobilePriceDock
        vehicleLabel={`${vehicle.year} ${vehicle.make} ${vehicle.model}`}
        price={result?.estimated_price_usd ?? null}
        low={result?.range_low_usd ?? null}
        high={result?.range_high_usd ?? null}
        loading={loading}
        sentinelId="us-hero-price-strip"
        formAnchorId="us-hero-form"
      />
    </section>
  );
}
