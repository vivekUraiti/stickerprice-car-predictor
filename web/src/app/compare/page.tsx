"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { m, useReducedMotion } from "motion/react";
import { Plus, Trash2 } from "lucide-react";
import { fetchOptions, postPredict } from "@/lib/api";
import { formatNumber, formatSignedUsd, formatUsd } from "@/lib/format";
import type { OptionsData, PredictRequest, PredictResponse } from "@/lib/types";
import { DependentCombobox } from "@/components/forms/DependentCombobox";
import { OdometerPrice } from "@/components/sticker/OdometerPrice";
import { TiltCard3D } from "@/components/three/TiltCard3D";
import {
  BlueprintRule,
  KineticHeadline,
  KineticSubheading,
  RevealUp,
} from "@/components/motion";

const CompareStage3D = dynamic(
  () => import("@/components/three/CompareStage3D").then((mod) => mod.CompareStage3D),
  { ssr: false }
);

interface CompareSlot {
  id: string;
  vehicle: PredictRequest;
  result: PredictResponse | null;
  loading: boolean;
  error: string | null;
}

const INITIAL_VEHICLES: PredictRequest[] = [
  {
    make: "Toyota",
    model: "Camry",
    trim: "SE",
    year: 2021,
    mileage_miles: 45000,
    fuel: "Gasoline",
    transmission: "Automatic",
    drivetrain: "FWD",
    body_type: "Sedan",
  },
  {
    make: "Honda",
    model: "Civic",
    trim: "Sport",
    year: 2022,
    mileage_miles: 32000,
    fuel: "Gasoline",
    transmission: "CVT",
    drivetrain: "FWD",
    body_type: "Sedan",
  },
];

export default function ComparePage() {
  const reduced = useReducedMotion();
  const [options, setOptions] = useState<OptionsData | null>(null);
  const [mobileTab, setMobileTab] = useState(0);
  const [slots, setSlots] = useState<CompareSlot[]>(() =>
    INITIAL_VEHICLES.map((v, i) => ({
      id: `slot-${i}`,
      vehicle: v,
      result: null,
      loading: true,
      error: null,
    }))
  );

  useEffect(() => {
    fetchOptions()
      .then(setOptions)
      .catch(() => {});
  }, []);

  const fetchSlot = async (id: string, vehicle: PredictRequest) => {
    setSlots((prev) =>
      prev.map((s) => (s.id === id ? { ...s, loading: true, error: null } : s))
    );
    try {
      const res = await postPredict(vehicle);
      setSlots((prev) =>
        prev.map((s) => (s.id === id ? { ...s, result: res, loading: false } : s))
      );
    } catch (err) {
      setSlots((prev) =>
        prev.map((s) =>
          s.id === id
            ? {
                ...s,
                result: null,
                loading: false,
                error: err instanceof Error ? err.message : "Failed to estimate.",
              }
            : s
        )
      );
    }
  };

  useEffect(() => {
    slots.forEach((s) => {
      if (!s.result && s.loading && !s.error) {
        fetchSlot(s.id, s.vehicle);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const updateVehicle = (id: string, patch: Partial<PredictRequest>) => {
    setSlots((prev) =>
      prev.map((s) => (s.id === id ? { ...s, vehicle: { ...s.vehicle, ...patch } } : s))
    );
  };

  const addSlot = () => {
    if (slots.length >= 3) return;
    const newId = `slot-${Date.now()}`;
    const vehicle: PredictRequest = {
      make: "Ford",
      model: "F-150",
      trim: "XLT",
      year: 2021,
      mileage_miles: 48000,
      fuel: "Gasoline",
      transmission: "Automatic",
      drivetrain: "4WD",
      body_type: "Pickup Truck",
    };
    const nextIdx = slots.length;
    setSlots((prev) => [...prev, { id: newId, vehicle, result: null, loading: true, error: null }]);
    setMobileTab(nextIdx);
    fetchSlot(newId, vehicle);
  };

  const removeSlot = (id: string, idx: number) => {
    if (slots.length <= 1) return;
    setSlots((prev) => prev.filter((s) => s.id !== id));
    setMobileTab((curr) => Math.max(0, curr >= idx ? curr - 1 : curr));
  };

  const prices = slots
    .map((s) => s.result?.estimated_price_usd)
    .filter((p): p is number => typeof p === "number");
  const lowestPrice = prices.length > 0 ? Math.min(...prices) : null;
  const safeTab = Math.min(mobileTab, Math.max(0, slots.length - 1));

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8 lg:py-14">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <KineticHeadline
            registrationTag="SPEC 04 · SIDE-BY-SIDE LEDGER"
            lines={["Compare vehicles"]}
            waitForPreloader
            className="font-display text-3xl font-black tracking-[-0.035em] text-ink sm:text-5xl"
          />
          <KineticSubheading delay={0.18} waitForPreloader>
            <p className="prose-measure mt-2 text-base leading-relaxed text-ink-muted">
              Place up to three used cars on one Monroney ledger to compare
              estimated advertised prices, test-error bands, and exact gaps
              against the lowest quote.
            </p>
          </KineticSubheading>
        </div>
        {slots.length < 3 && (
          <KineticSubheading delay={0.22} waitForPreloader>
            <m.button
              type="button"
              whileTap={reduced ? undefined : { scale: 0.97 }}
              onClick={addSlot}
              className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-[2px] bg-accent px-4 text-sm font-semibold text-accent-ink hover:opacity-90"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add vehicle ({slots.length}/3)
            </m.button>
          </KineticSubheading>
        )}
      </div>
      <BlueprintRule thickness="strong" mountImmediate className="mt-5" />

      {/* Single shared-canvas 3D multi-bay comparison showroom */}
      <CompareStage3D slots={slots} lowestPrice={lowestPrice} />

      {/* Mobile summary strip so all 2–3 prices stay scannable at once */}
      <div className="mt-6 grid grid-cols-2 gap-px border border-frame bg-hairline sm:grid-cols-3 lg:hidden">
        {slots.map((slot, idx) => {
          const letter = String.fromCharCode(65 + idx);
          const delta =
            slot.result && lowestPrice !== null
              ? slot.result.estimated_price_usd - lowestPrice
              : null;
          return (
            <button
              key={`mini-${slot.id}`}
              type="button"
              onClick={() => setMobileTab(idx)}
              className={`bg-surface p-3 text-left transition-colors ${
                safeTab === idx ? "bg-subtle" : ""
              }`}
            >
              <div className="font-mono-spec text-[10px] font-semibold uppercase text-ink-muted">
                Car {letter} · {slot.vehicle.model || "—"}
              </div>
              <div className="font-mono-spec mt-1 text-base font-bold text-ink">
                {slot.loading ? "…" : slot.result ? formatUsd(slot.result.estimated_price_usd) : "—"}
              </div>
              {delta !== null && prices.length > 1 && (
                <div
                  className={`font-mono-spec mt-0.5 text-[10px] font-semibold ${
                    delta === 0 ? "text-accent-text" : "text-danger"
                  }`}
                >
                  {delta === 0 ? "Lowest" : formatSignedUsd(delta)}
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* Mobile segmented switcher tabs */}
      <div
        role="tablist"
        aria-label="Select vehicle to edit"
        className="mt-3 grid border border-hairline bg-surface p-1 lg:hidden"
        style={{ gridTemplateColumns: `repeat(${slots.length}, minmax(0, 1fr))` }}
      >
        {slots.map((slot, idx) => {
          const active = safeTab === idx;
          const letter = String.fromCharCode(65 + idx);
          return (
            <button
              key={`tab-${slot.id}`}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setMobileTab(idx)}
              className={`relative min-h-11 rounded-[2px] text-xs font-semibold transition-colors ${
                active ? "text-canvas" : "text-ink-muted hover:text-ink"
              }`}
            >
              {active && (
                <m.span
                  layoutId="compare-active-tab"
                  transition={
                    reduced
                      ? { duration: 0 }
                      : { type: "spring", stiffness: 420, damping: 34 }
                  }
                  className="absolute inset-0 rounded-[2px] bg-ink"
                />
              )}
              <span className="relative z-10 font-mono-spec">Sticker {letter}</span>
            </button>
          );
        })}
      </div>

      {/* Side-by-side grid (desktop shows all; mobile shows active tab) */}
      <div
        className={`mt-5 grid grid-cols-1 gap-6 lg:mt-8 ${
          slots.length === 3 ? "lg:grid-cols-3" : "lg:grid-cols-2"
        }`}
      >
        {slots.map((slot, idx) => {
          const models = options?.models_by_make[slot.vehicle.make] ?? [];
          const trims =
            options?.trims_by_make_model[`${slot.vehicle.make} ${slot.vehicle.model}`] ?? [];
          const delta =
            slot.result && lowestPrice !== null
              ? slot.result.estimated_price_usd - lowestPrice
              : null;
          const hiddenOnMobile = safeTab !== idx;

          return (
            <RevealUp
              key={slot.id}
              index={idx}
              className={hiddenOnMobile ? "hidden lg:flex lg:flex-col" : "flex flex-col"}
            >
            <TiltCard3D maxTilt={2.5} className="flex flex-1 flex-col">
              <section className="sticker-frame flex h-full flex-col overflow-hidden">
              <div className="flex items-center justify-between bg-ink px-4 py-2.5 text-canvas">
                <span className="font-mono-spec text-xs font-semibold tracking-[0.1em] uppercase">
                  Sticker {String.fromCharCode(65 + idx)}
                </span>
                {slots.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeSlot(slot.id, idx)}
                    aria-label={`Remove sticker ${String.fromCharCode(65 + idx)}`}
                    className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-[2px] text-canvas/80 hover:bg-canvas/15 hover:text-canvas"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              </div>

              <div className="border-b border-hairline bg-subtle/60 px-4 py-4">
                <div className="sticker-label">Estimated advertised price</div>
                {slot.error ? (
                  <p role="alert" className="mt-2 text-xs font-medium text-danger">
                    {slot.error}
                  </p>
                ) : slot.loading ? (
                  <div className="mt-2 h-9 w-36 animate-pulse rounded-[2px] bg-hairline" />
                ) : slot.result ? (
                  <div className="mt-1.5 space-y-2">
                    <OdometerPrice
                      value={slot.result.estimated_price_usd}
                      className="text-3xl font-black text-ink"
                      showDelta={false}
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-mono-spec text-ink-muted">
                        {formatUsd(slot.result.range_low_usd)} – {formatUsd(slot.result.range_high_usd)}
                      </span>
                      {delta !== null && prices.length > 1 && (
                        <span
                          className={`font-mono-spec rounded-[2px] px-1.5 py-0.5 font-semibold ${
                            delta === 0
                              ? "bg-accent text-accent-ink"
                              : "border border-danger text-danger"
                          }`}
                        >
                          {delta === 0 ? "Lowest" : formatSignedUsd(delta)}
                        </span>
                      )}
                    </div>
                  </div>
                ) : null}
              </div>

              <div className="flex-1 space-y-3.5 p-4">
                <DependentCombobox
                  id={`${slot.id}-make`}
                  label="Make"
                  value={slot.vehicle.make}
                  options={options?.makes ?? []}
                  onChange={(make) =>
                    updateVehicle(slot.id, {
                      make,
                      model: options?.models_by_make[make]?.[0] ?? "",
                      trim: "",
                      body_type: undefined,
                    })
                  }
                />
                <DependentCombobox
                  id={`${slot.id}-model`}
                  label="Model"
                  value={slot.vehicle.model}
                  options={models}
                  onChange={(model) =>
                    updateVehicle(slot.id, { model, trim: "", body_type: undefined })
                  }
                />
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label htmlFor={`${slot.id}-year`} className="sticker-label block">
                      Year
                    </label>
                    <input
                      id={`${slot.id}-year`}
                      type="number"
                      inputMode="numeric"
                      min={1990}
                      max={2027}
                      value={slot.vehicle.year}
                      onChange={(e) =>
                        updateVehicle(slot.id, { year: Number(e.target.value) })
                      }
                      className="font-mono-spec h-11 w-full rounded-[2px] border border-hairline bg-surface px-2.5 text-base font-medium text-ink sm:text-sm"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor={`${slot.id}-mi`} className="sticker-label block">
                      Mileage
                    </label>
                    <input
                      id={`${slot.id}-mi`}
                      type="number"
                      inputMode="numeric"
                      min={1}
                      max={400000}
                      value={slot.vehicle.mileage_miles}
                      onChange={(e) =>
                        updateVehicle(slot.id, { mileage_miles: Number(e.target.value) })
                      }
                      className="font-mono-spec h-11 w-full rounded-[2px] border border-hairline bg-surface px-2.5 text-base font-medium text-ink sm:text-sm"
                    />
                  </div>
                </div>
                {trims.length > 0 && (
                  <DependentCombobox
                    id={`${slot.id}-trim`}
                    label="Trim"
                    value={slot.vehicle.trim ?? ""}
                    options={trims}
                    placeholder="Any trim"
                    onChange={(trim) => updateVehicle(slot.id, { trim })}
                  />
                )}

                <m.button
                  type="button"
                  whileTap={reduced ? undefined : { scale: 0.97 }}
                  onClick={() => fetchSlot(slot.id, slot.vehicle)}
                  disabled={slot.loading}
                  className="mt-2 min-h-11 w-full rounded-[2px] border border-frame bg-surface text-xs font-bold uppercase tracking-[0.06em] text-ink hover:bg-subtle disabled:opacity-50"
                >
                  {slot.loading ? "Updating…" : "Update estimate"}
                </m.button>
              </div>

              {slot.result && (
                <div className="font-mono-spec border-t border-hairline bg-subtle/40 px-4 py-2.5 text-xs text-ink-muted">
                  {slot.vehicle.year} · {formatNumber(slot.vehicle.mileage_miles)} mi ·{" "}
                  {slot.result.price_band}
                </div>
              )}
              </section>
            </TiltCard3D>
            </RevealUp>
          );
        })}
      </div>
    </div>
  );
}
