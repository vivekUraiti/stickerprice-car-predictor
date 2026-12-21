"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AnimatePresence, m, useReducedMotion } from "motion/react";
import { ArrowLeft, ArrowRight, ChevronUp, Lock, X } from "lucide-react";
import { fetchOptions, postPredict } from "@/lib/api";
import { formatUsd } from "@/lib/format";
import {
  estimateFormSchema,
  type EstimateFormParsed,
  type EstimateFormValues,
} from "@/lib/schemas";
import { parseShareParams } from "@/lib/share";
import type { OptionsData, PredictRequest, PredictResponse } from "@/lib/types";
import { DependentCombobox } from "@/components/forms/DependentCombobox";
import { CarOutlineSvg } from "@/components/sticker/CarOutlineSvg";
import { OdometerPrice } from "@/components/sticker/OdometerPrice";
import { WindowSticker } from "@/components/sticker/WindowSticker";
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
    loading: () => <CarOutlineSvg className="w-full max-w-lg text-ink" />,
  }
);

const STEPS = [
  { id: 0, label: "Vehicle" },
  { id: 1, label: "Specs" },
  { id: 2, label: "Optional" },
];

export function MultiStepEstimator() {
  const searchParams = useSearchParams();
  const reduced = useReducedMotion();
  const [step, setStep] = useState(0);
  const [options, setOptions] = useState<OptionsData | null>(null);
  const [result, setResult] = useState<PredictResponse | null>(null);
  const [submittedVehicle, setSubmittedVehicle] = useState<PredictRequest | null>(null);
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const requestIdRef = useRef(0);

  const form = useForm<EstimateFormValues, unknown, EstimateFormParsed>({
    resolver: zodResolver(estimateFormSchema),
    mode: "onTouched",
    defaultValues: {
      make: "Toyota",
      model: "Camry",
      year: 2021,
      mileage_miles: 45000,
      trim: "SE",
      msrp_usd: "",
      fuel: "Gasoline",
      transmission: "Automatic",
      drivetrain: "FWD",
      body_type: "Sedan",
      vin: "",
      seller_zip: "",
    },
  });

  const watched = form.watch();

  useEffect(() => {
    const parsed = parseShareParams(searchParams);
    if (Object.keys(parsed).length > 0) {
      form.reset({
        make: parsed.make ?? "Toyota",
        model: parsed.model ?? "Camry",
        year: parsed.year ?? 2021,
        mileage_miles: parsed.mileage_miles ?? 45000,
        trim: parsed.trim ?? "",
        msrp_usd: parsed.msrp_usd ?? "",
        fuel: parsed.fuel ?? "",
        transmission: parsed.transmission ?? "",
        drivetrain: parsed.drivetrain ?? "",
        body_type: parsed.body_type ?? "",
        vin: "",
        seller_zip: "",
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  useEffect(() => {
    fetchOptions()
      .then(setOptions)
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!sheetOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSheetOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [sheetOpen]);

  const toPredictPayload = (vals: EstimateFormValues | EstimateFormParsed): PredictRequest => ({
    make: vals.make || "",
    model: vals.model || "",
    year: Number(vals.year) || 2021,
    mileage_miles: Number(vals.mileage_miles) || 45000,
    trim: vals.trim || undefined,
    msrp_usd:
      vals.msrp_usd !== "" && vals.msrp_usd !== undefined
        ? Number(vals.msrp_usd)
        : undefined,
    fuel: vals.fuel || undefined,
    transmission: vals.transmission || undefined,
    drivetrain: vals.drivetrain || undefined,
    body_type: vals.body_type || undefined,
    vin: vals.vin || undefined,
    seller_zip: vals.seller_zip || undefined,
  });

  const onSubmit = async (values: EstimateFormParsed) => {
    const reqId = ++requestIdRef.current;
    const payload = toPredictPayload(values);
    setLoading(true);
    setApiError(null);
    try {
      const res = await postPredict(payload);
      if (reqId !== requestIdRef.current) return;
      setSubmittedVehicle(payload);
      setResult(res);
    } catch (err) {
      if (reqId !== requestIdRef.current) return;
      setApiError(err instanceof Error ? err.message : "Failed to get estimate.");
    } finally {
      if (reqId === requestIdRef.current) {
        setLoading(false);
      }
    }
  };

  const handleNext = async () => {
    if (step === 0) {
      const ok = await form.trigger(["make", "model", "year"]);
      if (ok) setStep(1);
    } else if (step === 1) {
      const ok = await form.trigger(["mileage_miles"]);
      if (ok) setStep(2);
    }
  };

  const models = options?.models_by_make[watched.make ?? ""] ?? [];
  const trims =
    options?.trims_by_make_model[`${watched.make ?? ""} ${watched.model ?? ""}`] ?? [];

  const currentVehicle = toPredictPayload(watched);
  const stickerVehicle = result && submittedVehicle ? submittedVehicle : currentVehicle;
  const summaryLabel =
    [stickerVehicle.year, stickerVehicle.make, stickerVehicle.model]
      .filter(Boolean)
      .join(" ") || "Your vehicle";

  return (
    <div className="mx-auto max-w-7xl px-4 pt-8 pb-28 sm:px-6 sm:pt-10 lg:px-8 lg:py-14">
      <div className="max-w-2xl">
        <KineticHeadline
          registrationTag="SPEC 02 · FULL 3-STEP ESTIMATOR"
          lines={["Estimate a used car"]}
          waitForPreloader
          className="font-display text-3xl font-black tracking-[-0.035em] text-ink sm:text-5xl"
        />
        <KineticSubheading delay={0.18} waitForPreloader>
          <p className="prose-measure mt-3 text-base leading-relaxed text-ink-muted">
            Enter required details in steps 1 and 2 to get an estimated advertised
            price right away. Step 3 adds optional original MSRP, VIN, or ZIP for
            tighter model context.
          </p>
        </KineticSubheading>
      </div>
      <BlueprintRule thickness="strong" mountImmediate className="mt-5" />

      <div className="mt-8 grid grid-cols-1 items-start gap-10 lg:mt-10 lg:grid-cols-12">
        {/* Form column */}
        <RevealUp mountImmediate delay={0.22} className="lg:col-span-7">
          <CarStage3D
            vehicle={currentVehicle}
            result={result}
            loading={loading}
            preferExplicitBodyType
            compact
            className="mb-5 rounded-[2px] border border-frame bg-surface p-3 sm:p-4"
          />
          <div
            role="tablist"
            aria-label="Estimator steps"
            className="grid grid-cols-3 border border-hairline bg-surface"
          >
            {STEPS.map((s) => {
              const active = s.id === step;
              return (
                <button
                  key={s.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setStep(s.id)}
                  className={`relative min-h-11 px-2.5 py-3 text-center text-xs font-semibold transition-colors sm:px-4 sm:text-left sm:text-sm ${
                    active ? "text-ink" : "text-ink-muted hover:text-ink"
                  }`}
                >
                  <span className="font-mono-spec mr-1 font-semibold">
                    0{s.id + 1}
                  </span>
                  <span>{s.label}</span>
                  {active && (
                    <m.span
                      layoutId="active-estimator-step"
                      transition={
                        reduced
                          ? { duration: 0 }
                          : { type: "spring", stiffness: 420, damping: 36 }
                      }
                      className="absolute bottom-0 left-0 right-0 h-0.5 bg-accent"
                    />
                  )}
                </button>
              );
            })}
          </div>

          <form
            onSubmit={form.handleSubmit(onSubmit)}
            className="mt-5 rounded-[2px] border border-frame bg-surface p-4 sm:mt-6 sm:p-6"
          >
            <AnimatePresence mode="wait">
              {step === 0 && (
                <m.div
                  key="step-0"
                  initial={reduced ? false : { opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={reduced ? undefined : { opacity: 0, x: -10 }}
                  transition={{ duration: 0.2 }}
                  className="grid grid-cols-1 gap-5 sm:grid-cols-2"
                >
                  <DependentCombobox
                    id="est-make"
                    label="Make *"
                    value={watched.make ?? ""}
                    options={options?.makes ?? []}
                    placeholder="Select or type make"
                    error={form.formState.errors.make?.message}
                    onChange={(make) => {
                      form.setValue("make", make, { shouldValidate: true });
                      form.setValue("model", options?.models_by_make[make]?.[0] ?? "", {
                        shouldValidate: false,
                      });
                      form.setValue("trim", "");
                    }}
                  />
                  <DependentCombobox
                    id="est-model"
                    label="Model *"
                    value={watched.model ?? ""}
                    options={models}
                    placeholder="Select or type model"
                    error={form.formState.errors.model?.message}
                    onChange={(model) => {
                      form.setValue("model", model, { shouldValidate: true });
                      form.setValue("trim", "");
                    }}
                  />
                  <div className="space-y-1.5">
                    <label htmlFor="est-year" className="sticker-label block">
                      Model Year * (1990–2027)
                    </label>
                    <input
                      id="est-year"
                      type="number"
                      inputMode="numeric"
                      {...form.register("year")}
                      className="font-mono-spec h-11 w-full rounded-[2px] border border-hairline bg-surface px-3 text-base font-medium text-ink hover:border-frame sm:text-sm"
                    />
                    {form.formState.errors.year && (
                      <p role="alert" className="text-xs font-medium text-danger">
                        {form.formState.errors.year.message}
                      </p>
                    )}
                  </div>
                  <DependentCombobox
                    id="est-trim"
                    label="Trim (optional)"
                    value={watched.trim ?? ""}
                    options={trims}
                    placeholder="e.g. SE, Limited, XLT"
                    onChange={(trim) => form.setValue("trim", trim)}
                  />
                </m.div>
              )}

              {step === 1 && (
                <m.div
                  key="step-1"
                  initial={reduced ? false : { opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={reduced ? undefined : { opacity: 0, x: -10 }}
                  transition={{ duration: 0.2 }}
                  className="grid grid-cols-1 gap-5 sm:grid-cols-2"
                >
                  <div className="space-y-1.5 sm:col-span-2">
                    <label htmlFor="est-mileage" className="sticker-label block">
                      Mileage in miles * (1–400,000)
                    </label>
                    <input
                      id="est-mileage"
                      type="number"
                      inputMode="numeric"
                      {...form.register("mileage_miles")}
                      className="font-mono-spec h-11 w-full max-w-xs rounded-[2px] border border-hairline bg-surface px-3 text-base font-medium text-ink hover:border-frame sm:text-sm"
                    />
                    {form.formState.errors.mileage_miles && (
                      <p role="alert" className="text-xs font-medium text-danger">
                        {form.formState.errors.mileage_miles.message}
                      </p>
                    )}
                  </div>

                  <DependentCombobox
                    id="est-fuel"
                    label="Fuel type"
                    value={watched.fuel ?? ""}
                    options={options?.fuels ?? ["Gasoline", "Hybrid", "Electric", "Diesel"]}
                    placeholder="Unknown / skip"
                    onChange={(fuel) => form.setValue("fuel", fuel)}
                  />
                  <DependentCombobox
                    id="est-trans"
                    label="Transmission"
                    value={watched.transmission ?? ""}
                    options={options?.transmissions ?? ["Automatic", "CVT", "Manual"]}
                    placeholder="Unknown / skip"
                    onChange={(transmission) => form.setValue("transmission", transmission)}
                  />
                  <DependentCombobox
                    id="est-drive"
                    label="Drivetrain"
                    value={watched.drivetrain ?? ""}
                    options={options?.drivetrains ?? ["FWD", "AWD", "4WD", "RWD"]}
                    placeholder="Unknown / skip"
                    onChange={(drivetrain) => form.setValue("drivetrain", drivetrain)}
                  />
                  <DependentCombobox
                    id="est-body"
                    label="Body type"
                    value={watched.body_type ?? ""}
                    options={options?.body_types ?? ["Sedan", "SUV", "Pickup Truck", "Hatchback", "Coupe", "Van"]}
                    placeholder="Unknown / skip"
                    onChange={(body_type) => form.setValue("body_type", body_type)}
                  />
                </m.div>
              )}

              {step === 2 && (
                <m.div
                  key="step-2"
                  initial={reduced ? false : { opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={reduced ? undefined : { opacity: 0, x: -10 }}
                  transition={{ duration: 0.2 }}
                  className="space-y-5"
                >
                  <div className="space-y-1.5">
                    <label htmlFor="est-msrp" className="sticker-label block">
                      Original factory MSRP in USD (optional, $5k–$500k)
                    </label>
                    <input
                      id="est-msrp"
                      type="number"
                      inputMode="numeric"
                      placeholder="Blank uses training make+model median"
                      {...form.register("msrp_usd")}
                      className="font-mono-spec h-11 w-full rounded-[2px] border border-hairline bg-surface px-3 text-base font-medium text-ink hover:border-frame sm:text-sm"
                    />
                    {form.formState.errors.msrp_usd && (
                      <p role="alert" className="text-xs font-medium text-danger">
                        {form.formState.errors.msrp_usd.message}
                      </p>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <label htmlFor="est-vin" className="sticker-label block">
                        VIN (optional, 17 chars)
                      </label>
                      <input
                        id="est-vin"
                        type="text"
                        maxLength={17}
                        placeholder="e.g. 4T1G11AK0MU..."
                        autoComplete="off"
                        {...form.register("vin")}
                        className="font-mono-spec h-11 w-full rounded-[2px] border border-hairline bg-surface px-3 text-base font-medium uppercase text-ink hover:border-frame sm:text-sm"
                      />
                      {form.formState.errors.vin && (
                        <p role="alert" className="text-xs font-medium text-danger">
                          {form.formState.errors.vin.message}
                        </p>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="est-zip" className="sticker-label block">
                        US ZIP code (optional, 5 digits)
                      </label>
                      <input
                        id="est-zip"
                        type="text"
                        inputMode="numeric"
                        maxLength={5}
                        placeholder="e.g. 90210"
                        autoComplete="off"
                        {...form.register("seller_zip")}
                        className="font-mono-spec h-11 w-full rounded-[2px] border border-hairline bg-surface px-3 text-base font-medium text-ink hover:border-frame sm:text-sm"
                      />
                      {form.formState.errors.seller_zip && (
                        <p role="alert" className="text-xs font-medium text-danger">
                          {form.formState.errors.seller_zip.message}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5 rounded-[2px] border border-hairline bg-subtle p-3.5 text-xs leading-relaxed text-ink-muted">
                    <Lock className="mt-0.5 h-4 w-4 shrink-0 text-accent-text" aria-hidden="true" />
                    <span>
                      Only the first 8 characters of your VIN (model and engine
                      family) and first 3 digits of your ZIP (region) are used
                      in memory during prediction. Neither field is logged,
                      stored, or included in shareable links.
                    </span>
                  </div>
                </m.div>
              )}
            </AnimatePresence>

            <div className="mt-7 flex flex-col gap-3 border-t border-hairline pt-5 sm:flex-row sm:items-center sm:justify-between">
              <m.button
                type="button"
                whileTap={reduced ? undefined : { scale: 0.97 }}
                disabled={step === 0}
                onClick={() => setStep((s) => Math.max(0, s - 1))}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-[2px] border border-hairline bg-surface px-4 text-sm font-semibold text-ink hover:border-frame disabled:opacity-40 sm:justify-start"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Back
              </m.button>

              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:gap-3">
                {step < 2 ? (
                  <>
                    <m.button
                      type="submit"
                      whileTap={reduced ? undefined : { scale: 0.97 }}
                      disabled={loading}
                      className="inline-flex min-h-11 items-center justify-center rounded-[2px] border border-frame bg-surface px-4 text-sm font-semibold text-ink hover:bg-subtle disabled:opacity-50"
                    >
                      {loading ? "Calculating…" : "Estimate now"}
                    </m.button>
                    <m.button
                      type="button"
                      whileTap={reduced ? undefined : { scale: 0.97 }}
                      onClick={handleNext}
                      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-[2px] bg-accent px-5 text-sm font-semibold text-accent-ink hover:opacity-90"
                    >
                      Next step
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </m.button>
                  </>
                ) : (
                  <m.button
                    type="submit"
                    whileTap={reduced ? undefined : { scale: 0.97 }}
                    disabled={loading}
                    className="inline-flex min-h-11 items-center justify-center gap-2 rounded-[2px] bg-accent px-6 text-sm font-semibold text-accent-ink hover:opacity-90 disabled:opacity-60"
                  >
                    {loading ? "Calculating…" : "Print sticker estimate"}
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </m.button>
                )}
              </div>
            </div>
          </form>
        </RevealUp>

        {/* Desktop side-by-side sticky sticker */}
        <div className="lg:col-span-5 lg:sticky lg:top-24">
          <WindowSticker
            vehicle={stickerVehicle}
            result={result}
            loading={loading}
            error={apiError}
          />
        </div>
      </div>

      {/* Mobile sticky bottom live-sticker summary bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t-2 border-frame bg-surface/95 px-4 pt-2.5 pb-[calc(0.65rem+env(safe-area-inset-bottom,0px))] backdrop-blur-sm lg:hidden">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="truncate font-mono-spec text-[11px] uppercase text-ink-muted">
              {summaryLabel}
            </div>
            {loading ? (
              <div className="mt-0.5 h-6 w-24 animate-pulse rounded-[2px] bg-hairline" />
            ) : result ? (
              <div className="flex flex-wrap items-baseline gap-2">
                <OdometerPrice
                  value={result.estimated_price_usd}
                  className="text-xl font-black text-ink"
                  showDelta={false}
                />
                <span className="font-mono-spec text-[11px] text-ink-muted">
                  {formatUsd(result.range_low_usd)}–{formatUsd(result.range_high_usd)}
                </span>
              </div>
            ) : (
              <div className="text-xs font-medium text-ink-muted">
                {apiError ? "Check inputs" : "Ready to calculate"}
              </div>
            )}
          </div>

          <m.button
            type="button"
            whileTap={reduced ? undefined : { scale: 0.96 }}
            onClick={() => setSheetOpen(true)}
            className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-[2px] bg-ink px-4 text-xs font-semibold text-canvas"
          >
            Sticker
            <ChevronUp className="h-4 w-4" aria-hidden="true" />
          </m.button>
        </div>
      </div>

      {/* Mobile full sticker bottom sheet */}
      <AnimatePresence>
        {sheetOpen && (
          <div className="fixed inset-0 z-50 flex flex-col justify-end lg:hidden">
            <m.div
              key="sheet-scrim"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: reduced ? 0 : 0.2 }}
              onClick={() => setSheetOpen(false)}
              className="fixed inset-0 bg-ink/55"
              aria-hidden="true"
            />
            <m.div
              key="sheet-panel"
              role="dialog"
              aria-modal="true"
              aria-label="Full Monroney window sticker"
              initial={reduced ? false : { y: "100%" }}
              animate={{ y: 0 }}
              exit={reduced ? undefined : { y: "100%" }}
              transition={
                reduced
                  ? { duration: 0 }
                  : { type: "spring", stiffness: 320, damping: 32 }
              }
              className="relative z-10 max-h-[88dvh] overflow-y-auto border-t-2 border-frame bg-canvas px-4 pt-4 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))]"
            >
              <div className="mb-3 flex items-center justify-between">
                <span className="sticker-label">Full Window Sticker</span>
                <button
                  type="button"
                  onClick={() => setSheetOpen(false)}
                  aria-label="Close sticker sheet"
                  className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-[2px] border border-hairline bg-surface text-ink"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
              <WindowSticker
                vehicle={stickerVehicle}
                result={result}
                loading={loading}
                error={apiError}
                disableTilt
              />
            </m.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
