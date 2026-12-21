"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { m, useReducedMotion } from "motion/react";
import { Plus, Trash2 } from "lucide-react";
import {
  fetchOptions,
  fetchRuOptions,
  postPredict,
  postRuPredict,
} from "@/lib/api";
import { useMarket } from "@/lib/MarketContext";
import {
  formatDistance,
  formatMoney,
  formatSignedMoney,
} from "@/lib/format";
import type {
  OptionsData,
  PredictRequest,
  PredictResponse,
  RuOptionsData,
  RuPredictRequest,
  RuPredictResponse,
} from "@/lib/types";
import { DependentCombobox } from "@/components/forms/DependentCombobox";
import { OdometerPrice } from "@/components/sticker/OdometerPrice";
import type { CompareStageBay } from "@/components/three/CompareStage3D";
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

interface UsCompareSlot {
  id: string;
  vehicle: PredictRequest;
  result: PredictResponse | null;
  loading: boolean;
  error: string | null;
}

interface RuCompareSlot {
  id: string;
  vehicle: RuPredictRequest;
  result: RuPredictResponse | null;
  loading: boolean;
  error: string | null;
}

const INITIAL_US: PredictRequest[] = [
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

const INITIAL_RU: RuPredictRequest[] = [
  {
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
    region: "Москва",
    city: "Москва",
    needs_repair: false,
  },
  {
    brand: "lada",
    name: "Лада Веста",
    year: 2021,
    mileage_km: 62000,
    engine_litres: 1.6,
    horsepower: 106,
    fuel: "бензин",
    transmission: "МКПП",
    drive: "передний",
    steering: "левый",
    body_type: "седан",
    color: "белый",
    region: "Новосибирская область",
    city: "Новосибирск",
    needs_repair: false,
  },
];

export default function ComparePage() {
  const { market, isRussia } = useMarket();
  const reduced = useReducedMotion();
  const [usOptions, setUsOptions] = useState<OptionsData | null>(null);
  const [ruOptions, setRuOptions] = useState<RuOptionsData | null>(null);
  const [mobileTab, setMobileTab] = useState(0);

  const [usSlots, setUsSlots] = useState<UsCompareSlot[]>(() =>
    INITIAL_US.map((v, i) => ({
      id: `us-slot-${i}`,
      vehicle: v,
      result: null,
      loading: true,
      error: null,
    }))
  );

  const [ruSlots, setRuSlots] = useState<RuCompareSlot[]>(() =>
    INITIAL_RU.map((v, i) => ({
      id: `ru-slot-${i}`,
      vehicle: v,
      result: null,
      loading: true,
      error: null,
    }))
  );

  useEffect(() => {
    fetchOptions().then(setUsOptions).catch(() => {});
    fetchRuOptions().then(setRuOptions).catch(() => {});
  }, []);

  const fetchUsSlot = async (id: string, vehicle: PredictRequest) => {
    setUsSlots((prev) =>
      prev.map((s) => (s.id === id ? { ...s, loading: true, error: null } : s))
    );
    try {
      const res = await postPredict(vehicle);
      setUsSlots((prev) =>
        prev.map((s) => (s.id === id ? { ...s, result: res, loading: false } : s))
      );
    } catch (err) {
      setUsSlots((prev) =>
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

  const fetchRuSlot = async (id: string, vehicle: RuPredictRequest) => {
    setRuSlots((prev) =>
      prev.map((s) => (s.id === id ? { ...s, loading: true, error: null } : s))
    );
    try {
      const res = await postRuPredict(vehicle);
      setRuSlots((prev) =>
        prev.map((s) => (s.id === id ? { ...s, result: res, loading: false } : s))
      );
    } catch (err) {
      setRuSlots((prev) =>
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
    usSlots.forEach((s) => {
      if (!s.result && s.loading && !s.error) fetchUsSlot(s.id, s.vehicle);
    });
    ruSlots.forEach((s) => {
      if (!s.result && s.loading && !s.error) fetchRuSlot(s.id, s.vehicle);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const activeCount = isRussia ? ruSlots.length : usSlots.length;
  const safeTab = Math.min(mobileTab, Math.max(0, activeCount - 1));

  const addSlot = () => {
    if (isRussia) {
      if (ruSlots.length >= 3) return;
      const newId = `ru-slot-${Date.now()}`;
      const vehicle: RuPredictRequest = {
        brand: "haval",
        name: "Haval Jolion",
        year: 2022,
        mileage_km: 42000,
        engine_litres: 1.5,
        horsepower: 150,
        fuel: "бензин",
        transmission: "РКПП",
        drive: "4WD",
        steering: "левый",
        body_type: "джип/suv 5 дв.",
        color: "серый",
        region: "Свердловская область",
        city: "Екатеринбург",
        needs_repair: false,
      };
      const nextIdx = ruSlots.length;
      setRuSlots((prev) => [
        ...prev,
        { id: newId, vehicle, result: null, loading: true, error: null },
      ]);
      setMobileTab(nextIdx);
      fetchRuSlot(newId, vehicle);
    } else {
      if (usSlots.length >= 3) return;
      const newId = `us-slot-${Date.now()}`;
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
      const nextIdx = usSlots.length;
      setUsSlots((prev) => [
        ...prev,
        { id: newId, vehicle, result: null, loading: true, error: null },
      ]);
      setMobileTab(nextIdx);
      fetchUsSlot(newId, vehicle);
    }
  };

  const prices = isRussia
    ? ruSlots
        .map((s) => s.result?.estimated_price_rub)
        .filter((p): p is number => typeof p === "number")
    : usSlots
        .map((s) => s.result?.estimated_price_usd)
        .filter((p): p is number => typeof p === "number");

  const lowestPrice = prices.length > 0 ? Math.min(...prices) : null;

  const stageBays: CompareStageBay[] = isRussia
    ? ruSlots.map((s) => {
        const bLabel =
          ruOptions?.brands.find((b) => b.value === s.vehicle.brand)?.label ??
          s.vehicle.brand.toUpperCase();
        const mOnly = s.vehicle.name
          .toLowerCase()
          .startsWith(s.vehicle.brand.toLowerCase())
          ? s.vehicle.name.slice(s.vehicle.brand.length).trim() || s.vehicle.name
          : s.vehicle.name;
        return {
          id: s.id,
          make: bLabel,
          model: mOnly,
          year: s.vehicle.year,
          mileageMilesEquiv: Math.round(s.vehicle.mileage_km * 0.621371),
          bodyType: s.vehicle.body_type,
          drive: s.vehicle.drive,
          steering: s.vehicle.steering,
          price: s.result?.estimated_price_rub ?? null,
          loading: s.loading,
        };
      })
    : usSlots.map((s) => ({
        id: s.id,
        make: s.vehicle.make,
        model: s.vehicle.model,
        year: s.vehicle.year,
        mileageMilesEquiv: s.vehicle.mileage_miles,
        bodyType: s.vehicle.body_type,
        drive: s.vehicle.drivetrain,
        steering: "левый",
        price: s.result?.estimated_price_usd ?? null,
        loading: s.loading,
      }));

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8 lg:py-14">
      {/* Clear Active Market Isolation Banner */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-[2px] border border-frame bg-subtle px-3.5 py-2 font-mono-spec text-[11px] font-semibold uppercase tracking-[0.07em]">
        <span className="text-ink">
          {isRussia
            ? "ACTIVE MODEL: RUSSIA (DROM.RU 2007–2025) · ALL QUOTES IN RUB (₽) & KILOMETERS"
            : "ACTIVE MODEL: USA (CARS.COM) · ALL QUOTES IN USD ($) & MILES"}
        </span>
        <span className="text-accent-text">ZERO CROSS-CURRENCY MIXING</span>
      </div>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <KineticHeadline
            registrationTag={
              isRussia
                ? "ПТС DOSSIER 04 · SIDE-BY-SIDE RUB COMPARISON"
                : "SPEC 04 · SIDE-BY-SIDE USD LEDGER"
            }
            lines={[
              isRussia
                ? "Compare Russian-market cars"
                : "Compare USA vehicles",
            ]}
            waitForPreloader
            className="font-display text-3xl font-black tracking-[-0.035em] text-ink sm:text-5xl"
          />
          <KineticSubheading delay={0.16} waitForPreloader>
            <p className="prose-measure mt-2 text-base leading-relaxed text-ink-muted">
              {isRussia
                ? "Compare up to three Russian-market vehicles in RUB (₽) across regions, kilometer odometer readings, engine specs, and steering layouts."
                : "Place up to three USA used cars on one Monroney ledger to compare estimated advertised USD prices, test-error bands, and exact dollar gaps."}
            </p>
          </KineticSubheading>
        </div>

        {activeCount < 3 && (
          <m.button
            type="button"
            whileTap={reduced ? undefined : { scale: 0.97 }}
            onClick={addSlot}
            className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-[2px] bg-accent px-4 text-sm font-semibold text-accent-ink hover:opacity-90"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add vehicle ({activeCount}/3)
          </m.button>
        )}
      </div>
      <BlueprintRule thickness="strong" mountImmediate className="mt-5" />

      <CompareStage3D market={market} bays={stageBays} lowestPrice={lowestPrice} />

      {/* Mobile summary strip */}
      <div className="mt-6 grid grid-cols-2 gap-px border border-frame bg-hairline sm:grid-cols-3 lg:hidden">
        {stageBays.map((bay, idx) => {
          const letter = String.fromCharCode(65 + idx);
          const delta =
            bay.price !== null && lowestPrice !== null
              ? bay.price - lowestPrice
              : null;
          return (
            <button
              key={`mini-${bay.id}`}
              type="button"
              onClick={() => setMobileTab(idx)}
              className={`bg-surface p-3 text-left transition-colors ${
                safeTab === idx ? "bg-subtle" : ""
              }`}
            >
              <div className="font-mono-spec text-[10px] font-semibold uppercase text-ink-muted">
                Car {letter} · {bay.model || "—"}
              </div>
              <div className="font-mono-spec mt-1 text-base font-bold text-ink">
                {bay.loading
                  ? "…"
                  : bay.price !== null
                    ? formatMoney(bay.price, market)
                    : "—"}
              </div>
              {delta !== null && prices.length > 1 && (
                <div
                  className={`font-mono-spec mt-0.5 text-[10px] font-semibold ${
                    delta === 0 ? "text-accent-text" : "text-danger"
                  }`}
                >
                  {delta === 0 ? "Lowest" : formatSignedMoney(delta, market)}
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* Mobile segmented tabs */}
      <div
        role="tablist"
        aria-label="Select vehicle to edit"
        className="mt-3 grid border border-hairline bg-surface p-1 lg:hidden"
        style={{ gridTemplateColumns: `repeat(${activeCount}, minmax(0, 1fr))` }}
      >
        {stageBays.map((bay, idx) => {
          const active = safeTab === idx;
          const letter = String.fromCharCode(65 + idx);
          return (
            <button
              key={`tab-${bay.id}`}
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
              <span className="relative z-10 font-mono-spec">
                {isRussia ? `ПТС ${letter}` : `Sticker ${letter}`}
              </span>
            </button>
          );
        })}
      </div>

      {/* Side-by-side cards */}
      <div
        className={`mt-5 grid grid-cols-1 gap-6 lg:mt-8 ${
          activeCount === 3 ? "lg:grid-cols-3" : "lg:grid-cols-2"
        }`}
      >
        {isRussia
          ? ruSlots.map((slot, idx) => {
              const models = ruOptions?.models_by_brand[slot.vehicle.brand] ?? [
                slot.vehicle.name,
              ];
              const delta =
                slot.result && lowestPrice !== null
                  ? slot.result.estimated_price_rub - lowestPrice
                  : null;
              const hiddenOnMobile = safeTab !== idx;

              return (
                <RevealUp
                  key={slot.id}
                  index={idx}
                  className={
                    hiddenOnMobile ? "hidden lg:flex lg:flex-col" : "flex flex-col"
                  }
                >
                  <TiltCard3D maxTilt={2} className="flex flex-1 flex-col">
                    <section className="passport-frame flex h-full flex-col overflow-hidden">
                      <div className="flex items-center justify-between bg-[#0F131A] px-4 py-2.5 text-[#F3F5F9]">
                        <span className="font-mono-spec text-xs font-semibold uppercase tracking-[0.1em]">
                          ПТС {String.fromCharCode(65 + idx)} · RUB
                        </span>
                        {ruSlots.length > 1 && (
                          <button
                            type="button"
                            onClick={() => {
                              setRuSlots((prev) => prev.filter((s) => s.id !== slot.id));
                              setMobileTab((curr) =>
                                Math.max(0, curr >= idx ? curr - 1 : curr)
                              );
                            }}
                            aria-label={`Remove ПТС ${String.fromCharCode(65 + idx)}`}
                            className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-[2px] text-white/80 hover:bg-white/15 hover:text-white"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        )}
                      </div>

                      <div className="border-b border-hairline bg-subtle/60 px-4 py-4">
                        <div className="sticker-label">
                          Estimated advertised price (₽ RUB)
                        </div>
                        {slot.error ? (
                          <p role="alert" className="mt-2 text-xs font-medium text-danger">
                            {slot.error}
                          </p>
                        ) : slot.loading ? (
                          <div className="mt-2 h-9 w-36 animate-pulse rounded-[2px] bg-hairline" />
                        ) : slot.result ? (
                          <div className="mt-1.5 space-y-2">
                            <OdometerPrice
                              value={slot.result.estimated_price_rub}
                              market="ru"
                              className="text-3xl font-black text-ink"
                              showDelta={false}
                            />
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                              <span className="font-mono-spec text-ink-muted">
                                {formatMoney(slot.result.range_low_rub, "ru")} –{" "}
                                {formatMoney(slot.result.range_high_rub, "ru")}
                              </span>
                              {delta !== null && prices.length > 1 && (
                                <span
                                  className={`font-mono-spec rounded-[2px] px-1.5 py-0.5 font-semibold ${
                                    delta === 0
                                      ? "bg-accent text-accent-ink"
                                      : "border border-danger text-danger"
                                  }`}
                                >
                                  {delta === 0
                                    ? "Lowest"
                                    : formatSignedMoney(delta, "ru")}
                                </span>
                              )}
                            </div>
                          </div>
                        ) : null}
                      </div>

                      <div className="flex-1 space-y-3.5 p-4">
                        <DependentCombobox
                          id={`${slot.id}-brand`}
                          label="Brand"
                          value={slot.vehicle.brand}
                          options={
                            ruOptions?.brands ?? [{ value: "toyota", label: "Toyota" }]
                          }
                          allowCustom={false}
                          onChange={(brand) => {
                            const nextName =
                              ruOptions?.models_by_brand[brand]?.[0] ?? "";
                            const typ = ruOptions?.typical_specs_by_model[nextName];
                            setRuSlots((prev) =>
                              prev.map((s) =>
                                s.id === slot.id
                                  ? {
                                      ...s,
                                      vehicle: {
                                        ...s.vehicle,
                                        brand,
                                        name: nextName,
                                        ...(typ ?? {}),
                                      },
                                    }
                                  : s
                              )
                            );
                          }}
                        />
                        <DependentCombobox
                          id={`${slot.id}-name`}
                          label="Model"
                          value={slot.vehicle.name}
                          options={models}
                          onChange={(name) => {
                            const typ = ruOptions?.typical_specs_by_model[name];
                            setRuSlots((prev) =>
                              prev.map((s) =>
                                s.id === slot.id
                                  ? {
                                      ...s,
                                      vehicle: {
                                        ...s.vehicle,
                                        name,
                                        ...(typ ?? {}),
                                      },
                                    }
                                  : s
                              )
                            );
                          }}
                        />
                        <div className="grid grid-cols-2 gap-3">
                          <div className="space-y-1.5">
                            <label
                              htmlFor={`${slot.id}-year`}
                              className="sticker-label block"
                            >
                              Year
                            </label>
                            <input
                              id={`${slot.id}-year`}
                              type="number"
                              inputMode="numeric"
                              min={1980}
                              max={2025}
                              value={slot.vehicle.year}
                              onChange={(e) =>
                                setRuSlots((prev) =>
                                  prev.map((s) =>
                                    s.id === slot.id
                                      ? {
                                          ...s,
                                          vehicle: {
                                            ...s.vehicle,
                                            year: Number(e.target.value),
                                          },
                                        }
                                      : s
                                  )
                                )
                              }
                              className="font-mono-spec h-11 w-full rounded-[2px] border border-hairline bg-surface px-2.5 text-base font-medium text-ink sm:text-sm"
                            />
                          </div>
                          <div className="space-y-1.5">
                            <label
                              htmlFor={`${slot.id}-km`}
                              className="sticker-label block"
                            >
                              Kilometers (km)
                            </label>
                            <input
                              id={`${slot.id}-km`}
                              type="number"
                              inputMode="numeric"
                              min={100}
                              max={1000000}
                              value={slot.vehicle.mileage_km}
                              onChange={(e) =>
                                setRuSlots((prev) =>
                                  prev.map((s) =>
                                    s.id === slot.id
                                      ? {
                                          ...s,
                                          vehicle: {
                                            ...s.vehicle,
                                            mileage_km: Number(e.target.value),
                                          },
                                        }
                                      : s
                                  )
                                )
                              }
                              className="font-mono-spec h-11 w-full rounded-[2px] border border-hairline bg-surface px-2.5 text-base font-medium text-ink sm:text-sm"
                            />
                          </div>
                        </div>

                        <DependentCombobox
                          id={`${slot.id}-region`}
                          label="Region"
                          value={slot.vehicle.region ?? "Москва"}
                          options={
                            ruOptions?.regions ?? [
                              "Москва",
                              "Новосибирская область",
                              "Приморский край",
                            ]
                          }
                          onChange={(region) => {
                            const city =
                              ruOptions?.cities_by_region[region]?.[0] ?? region;
                            setRuSlots((prev) =>
                              prev.map((s) =>
                                s.id === slot.id
                                  ? {
                                      ...s,
                                      vehicle: { ...s.vehicle, region, city },
                                    }
                                  : s
                              )
                            );
                          }}
                        />

                        <m.button
                          type="button"
                          whileTap={reduced ? undefined : { scale: 0.97 }}
                          onClick={() => fetchRuSlot(slot.id, slot.vehicle)}
                          disabled={slot.loading}
                          className="mt-2 min-h-11 w-full rounded-[2px] border border-frame bg-surface text-xs font-bold uppercase tracking-[0.06em] text-ink hover:bg-subtle disabled:opacity-50"
                        >
                          {slot.loading ? "Updating…" : "Update RUB estimate"}
                        </m.button>
                      </div>

                      {slot.result && (
                        <div className="font-mono-spec border-t border-hairline bg-subtle/40 px-4 py-2.5 text-xs text-ink-muted">
                          {slot.vehicle.year} ·{" "}
                          {formatDistance(slot.vehicle.mileage_km, "ru")} ·{" "}
                          {slot.vehicle.region ?? "Москва"}
                        </div>
                      )}
                    </section>
                  </TiltCard3D>
                </RevealUp>
              );
            })
          : usSlots.map((slot, idx) => {
              const models = usOptions?.models_by_make[slot.vehicle.make] ?? [];
              const trims =
                usOptions?.trims_by_make_model[
                  `${slot.vehicle.make} ${slot.vehicle.model}`
                ] ?? [];
              const delta =
                slot.result && lowestPrice !== null
                  ? slot.result.estimated_price_usd - lowestPrice
                  : null;
              const hiddenOnMobile = safeTab !== idx;

              return (
                <RevealUp
                  key={slot.id}
                  index={idx}
                  className={
                    hiddenOnMobile ? "hidden lg:flex lg:flex-col" : "flex flex-col"
                  }
                >
                  <TiltCard3D maxTilt={2.5} className="flex flex-1 flex-col">
                    <section className="sticker-frame flex h-full flex-col overflow-hidden">
                      <div className="flex items-center justify-between bg-ink px-4 py-2.5 text-canvas">
                        <span className="font-mono-spec text-xs font-semibold uppercase tracking-[0.1em]">
                          Sticker {String.fromCharCode(65 + idx)} · USD
                        </span>
                        {usSlots.length > 1 && (
                          <button
                            type="button"
                            onClick={() => {
                              setUsSlots((prev) => prev.filter((s) => s.id !== slot.id));
                              setMobileTab((curr) =>
                                Math.max(0, curr >= idx ? curr - 1 : curr)
                              );
                            }}
                            aria-label={`Remove sticker ${String.fromCharCode(65 + idx)}`}
                            className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-[2px] text-canvas/80 hover:bg-canvas/15 hover:text-canvas"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        )}
                      </div>

                      <div className="border-b border-hairline bg-subtle/60 px-4 py-4">
                        <div className="sticker-label">
                          Estimated advertised price ($ USD)
                        </div>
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
                              market="us"
                              className="text-3xl font-black text-ink"
                              showDelta={false}
                            />
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                              <span className="font-mono-spec text-ink-muted">
                                {formatMoney(slot.result.range_low_usd, "us")} –{" "}
                                {formatMoney(slot.result.range_high_usd, "us")}
                              </span>
                              {delta !== null && prices.length > 1 && (
                                <span
                                  className={`font-mono-spec rounded-[2px] px-1.5 py-0.5 font-semibold ${
                                    delta === 0
                                      ? "bg-accent text-accent-ink"
                                      : "border border-danger text-danger"
                                  }`}
                                >
                                  {delta === 0
                                    ? "Lowest"
                                    : formatSignedMoney(delta, "us")}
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
                          options={usOptions?.makes ?? []}
                          onChange={(make) =>
                            setUsSlots((prev) =>
                              prev.map((s) =>
                                s.id === slot.id
                                  ? {
                                      ...s,
                                      vehicle: {
                                        ...s.vehicle,
                                        make,
                                        model:
                                          usOptions?.models_by_make[make]?.[0] ?? "",
                                        trim: "",
                                        body_type: undefined,
                                      },
                                    }
                                  : s
                              )
                            )
                          }
                        />
                        <DependentCombobox
                          id={`${slot.id}-model`}
                          label="Model"
                          value={slot.vehicle.model}
                          options={models}
                          onChange={(model) =>
                            setUsSlots((prev) =>
                              prev.map((s) =>
                                s.id === slot.id
                                  ? {
                                      ...s,
                                      vehicle: {
                                        ...s.vehicle,
                                        model,
                                        trim: "",
                                        body_type: undefined,
                                      },
                                    }
                                  : s
                              )
                            )
                          }
                        />
                        <div className="grid grid-cols-2 gap-3">
                          <div className="space-y-1.5">
                            <label
                              htmlFor={`${slot.id}-year`}
                              className="sticker-label block"
                            >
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
                                setUsSlots((prev) =>
                                  prev.map((s) =>
                                    s.id === slot.id
                                      ? {
                                          ...s,
                                          vehicle: {
                                            ...s.vehicle,
                                            year: Number(e.target.value),
                                          },
                                        }
                                      : s
                                  )
                                )
                              }
                              className="font-mono-spec h-11 w-full rounded-[2px] border border-hairline bg-surface px-2.5 text-base font-medium text-ink sm:text-sm"
                            />
                          </div>
                          <div className="space-y-1.5">
                            <label
                              htmlFor={`${slot.id}-mi`}
                              className="sticker-label block"
                            >
                              Miles (mi)
                            </label>
                            <input
                              id={`${slot.id}-mi`}
                              type="number"
                              inputMode="numeric"
                              min={1}
                              max={400000}
                              value={slot.vehicle.mileage_miles}
                              onChange={(e) =>
                                setUsSlots((prev) =>
                                  prev.map((s) =>
                                    s.id === slot.id
                                      ? {
                                          ...s,
                                          vehicle: {
                                            ...s.vehicle,
                                            mileage_miles: Number(e.target.value),
                                          },
                                        }
                                      : s
                                  )
                                )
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
                            onChange={(trim) =>
                              setUsSlots((prev) =>
                                prev.map((s) =>
                                  s.id === slot.id
                                    ? { ...s, vehicle: { ...s.vehicle, trim } }
                                    : s
                                )
                              )
                            }
                          />
                        )}

                        <m.button
                          type="button"
                          whileTap={reduced ? undefined : { scale: 0.97 }}
                          onClick={() => fetchUsSlot(slot.id, slot.vehicle)}
                          disabled={slot.loading}
                          className="mt-2 min-h-11 w-full rounded-[2px] border border-frame bg-surface text-xs font-bold uppercase tracking-[0.06em] text-ink hover:bg-subtle disabled:opacity-50"
                        >
                          {slot.loading ? "Updating…" : "Update USD estimate"}
                        </m.button>
                      </div>

                      {slot.result && (
                        <div className="font-mono-spec border-t border-hairline bg-subtle/40 px-4 py-2.5 text-xs text-ink-muted">
                          {slot.vehicle.year} ·{" "}
                          {formatDistance(slot.vehicle.mileage_miles, "us")} ·{" "}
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
