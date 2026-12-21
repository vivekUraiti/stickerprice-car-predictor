"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, Copy, Info, SlidersHorizontal } from "lucide-react";
import { m, useReducedMotion } from "motion/react";
import { formatNumber, formatUsd } from "@/lib/format";
import { buildAbsoluteShareUrl, buildShareUrl } from "@/lib/share";
import type { PredictRequest, PredictResponse } from "@/lib/types";
import { OdometerPrice } from "./OdometerPrice";
import { RangeBar } from "./RangeBar";
import { TiltCard3D } from "@/components/three/TiltCard3D";
import { AdvertisedBadgeStamp, MonroneyCardEntrance } from "@/components/motion";

interface WindowStickerProps {
  vehicle: Partial<PredictRequest>;
  result: PredictResponse | null;
  loading?: boolean;
  error?: string | null;
  showActions?: boolean;
  compact?: boolean;
  disableTilt?: boolean;
}

export function WindowSticker({
  vehicle,
  result,
  loading = false,
  error = null,
  showActions = true,
  compact = false,
  disableTilt = false,
}: WindowStickerProps) {
  const reduced = useReducedMotion();
  const [copied, setCopied] = useState(false);

  const title =
    [vehicle.year, vehicle.make, vehicle.model, vehicle.trim]
      .filter(Boolean)
      .join(" ") || "Select a vehicle";

  const handleCopyShare = async () => {
    const url = buildAbsoluteShareUrl("/estimate", vehicle);
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      // Clipboard blocked in some contexts; ignore silently
    }
  };

  const whatIfHref = buildShareUrl("/what-if", vehicle);

  return (
    <TiltCard3D maxTilt={3} disabled={disableTilt}>
      <MonroneyCardEntrance
        aria-label="Window sticker price estimate"
        className="sticker-frame overflow-hidden"
      >
      {/* Monroney header strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-ink px-4 py-3 text-canvas sm:px-5">
        <span className="font-mono-spec text-[11px] font-semibold tracking-[0.1em] uppercase">
          Monroney-Style Estimate
        </span>
        <AdvertisedBadgeStamp />
      </div>

      {/* Vehicle title */}
      <div className="border-b border-hairline px-4 py-4 sm:px-5">
        <div className="sticker-label">Vehicle</div>
        <div className="font-display mt-1 text-xl font-extrabold leading-tight tracking-[-0.025em] text-ink sm:text-2xl">
          {title}
        </div>
      </div>

      {/* Spec ledger */}
      <dl className="grid grid-cols-2 divide-y divide-hairline border-b border-hairline text-sm">
        <div className="border-r border-hairline px-4 py-2.5 sm:px-5">
          <dt className="sticker-label">Mileage</dt>
          <dd className="font-mono-spec mt-0.5 font-medium text-ink">
            {vehicle.mileage_miles
              ? `${formatNumber(vehicle.mileage_miles)} mi`
              : "—"}
          </dd>
        </div>
        <div className="px-4 py-2.5 sm:px-5">
          <dt className="sticker-label">Fuel / Trans</dt>
          <dd className="mt-0.5 truncate font-medium text-ink">
            {[vehicle.fuel, vehicle.transmission].filter(Boolean).join(" · ") || "Unknown"}
          </dd>
        </div>
        {!compact && (
          <>
            <div className="border-r border-hairline px-4 py-2.5 sm:px-5">
              <dt className="sticker-label">Drivetrain</dt>
              <dd className="font-mono-spec mt-0.5 font-medium text-ink">
                {vehicle.drivetrain || "Unknown"}
              </dd>
            </div>
            <div className="px-4 py-2.5 sm:px-5">
              <dt className="sticker-label">Body Type</dt>
              <dd className="mt-0.5 font-medium text-ink">
                {vehicle.body_type || "Unknown"}
              </dd>
            </div>
            <div className="border-r border-hairline px-4 py-2.5 sm:px-5">
              <dt className="sticker-label">Original MSRP</dt>
              <dd className="font-mono-spec mt-0.5 font-medium text-ink">
                {vehicle.msrp_usd
                  ? formatUsd(vehicle.msrp_usd)
                  : result?.typical_msrp_usd
                    ? `~${formatUsd(result.typical_msrp_usd)} (typ.)`
                    : "Not provided"}
              </dd>
            </div>
            <div className="px-4 py-2.5 sm:px-5">
              <dt className="sticker-label">VIN / ZIP</dt>
              <dd className="font-mono-spec mt-0.5 font-medium text-ink">
                {result
                  ? result.has_vin
                    ? "Applied (hidden)"
                    : "Omitted"
                  : vehicle.vin
                    ? "Entered (private)"
                    : "Omitted"}
              </dd>
            </div>
          </>
        )}
      </dl>

      {/* Main price block */}
      <div className="bg-subtle/60 px-4 py-5 sm:px-5">
        <div className="sticker-label">Estimated Advertised Price</div>

        {error ? (
          <p role="alert" className="mt-2 text-sm font-medium text-danger">
            {error}
          </p>
        ) : loading ? (
          <div className="mt-3 space-y-2.5" aria-live="polite" aria-busy="true">
            <div className="h-11 w-48 animate-pulse rounded-[2px] bg-hairline" />
            <div className="h-4 w-64 max-w-full animate-pulse rounded-[2px] bg-hairline" />
          </div>
        ) : result ? (
          <div className="mt-2 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <OdometerPrice
                value={result.estimated_price_usd}
                className="text-4xl font-black tracking-[-0.035em] text-ink sm:text-5xl"
              />
              <span className="font-mono-spec rounded-[2px] border border-hairline bg-surface px-2 py-1 text-[11px] font-medium text-ink-muted">
                {result.price_band}
              </span>
            </div>

            <RangeBar
              estimate={result.estimated_price_usd}
              low={result.range_low_usd}
              high={result.range_high_usd}
              coveragePct={result.range_coverage_pct}
            />

            {result.accuracy_note && (
              <p className="flex items-start gap-2 rounded-[2px] border border-hairline bg-surface px-3 py-2.5 text-xs leading-relaxed text-ink-muted">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent-text" aria-hidden="true" />
                <span>{result.accuracy_note}</span>
              </p>
            )}
          </div>
        ) : (
          <p className="mt-2 text-sm text-ink-muted">
            Enter make, model, year, and mileage to print your estimate.
          </p>
        )}
      </div>

      {/* Actions */}
      {showActions && result && !loading && (
        <div className="flex flex-wrap items-center gap-2 border-t border-hairline bg-surface px-4 py-3.5 sm:px-5">
          <m.button
            type="button"
            whileTap={reduced ? undefined : { scale: 0.97 }}
            onClick={handleCopyShare}
            className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-[2px] border border-frame bg-surface px-3.5 text-xs font-semibold text-ink transition-colors hover:bg-subtle sm:flex-none"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-accent-text" aria-hidden="true" />
                Copied (no VIN/ZIP)
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                Copy share link
              </>
            )}
          </m.button>
          <m.div whileTap={reduced ? undefined : { scale: 0.97 }} className="flex-1 sm:flex-none">
            <Link
              href={whatIfHref}
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-[2px] bg-accent px-3.5 text-xs font-semibold text-accent-ink transition-opacity hover:opacity-90"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              What-If curve
            </Link>
          </m.div>
        </div>
      )}

      <div className="border-t border-hairline px-4 py-2.5 text-[11px] leading-snug text-ink-muted sm:px-5">
        Estimated advertised price only—never a guaranteed transaction price or
        appraisal.{" "}
        <span className="font-mono-spec font-medium text-ink">
          CAR_YEAR={result?.car_year ?? 2026}
        </span>
      </div>
      </MonroneyCardEntrance>
    </TiltCard3D>
  );
}
