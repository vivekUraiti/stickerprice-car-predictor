"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { AlertTriangle, ShieldCheck } from "lucide-react";
import { fetchInsights, fetchMetrics } from "@/lib/api";
import { formatNumber, formatUsd } from "@/lib/format";
import type { InsightsData, MetricsData } from "@/lib/types";
import {
  BlueprintRule,
  KineticHeadline,
  KineticSubheading,
  ParallaxTick,
  RevealUp,
} from "@/components/motion";

const PipelineBlueprint3D = dynamic(
  () => import("@/components/three/PipelineBlueprint3D").then((mod) => mod.PipelineBlueprint3D),
  { ssr: false }
);

const NUMERIC_FEATURES = [
  "year",
  "vehicle_age",
  "mileage_miles",
  "miles_per_year",
  "msrp_usd",
  "msrp_missing",
];

const CATEGORICAL_FEATURES = [
  "make",
  "model",
  "fuel",
  "transmission",
  "drivetrain",
  "body_type",
  "make_model",
  "model_trim",
  "model_year",
  "vin_start",
  "region",
];

export default function MethodPage() {
  const [insights, setInsights] = useState<InsightsData | null>(null);
  const [metrics, setMetrics] = useState<MetricsData | null>(null);

  useEffect(() => {
    fetchInsights().then(setInsights).catch(() => {});
    fetchMetrics().then(setMetrics).catch(() => {});
  }, []);

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8 lg:py-14">
      <div className="max-w-2xl">
        <KineticHeadline
          registrationTag="SPEC 07 · PIPELINE & LIMITS"
          lines={["Method & limits"]}
          waitForPreloader
          className="font-display text-3xl font-black tracking-[-0.035em] text-ink sm:text-5xl"
        />
        <KineticSubheading delay={0.18} waitForPreloader>
          <p className="prose-measure mt-3 text-base leading-relaxed text-ink-muted">
            Exact row counts after every notebook cleaning rule, the 17-feature
            schema shared by training and inference, privacy controls, and known
            limits of advertised-price modeling.
          </p>
        </KineticSubheading>
      </div>
      <BlueprintRule thickness="strong" mountImmediate className="mt-5" />

      {/* 4D Scroll-Linked Pipeline Blueprint Plates */}
      <PipelineBlueprint3D insights={insights} metrics={metrics} />

      {/* Cleaning funnel */}
      <RevealUp as="section" className="mt-10">
        <ParallaxTick range={4} className="mb-1.5">
          <div className="font-mono-spec text-[10px] font-medium uppercase tracking-[0.12em] text-ink-muted">
            Stage 01 · Deterministic row filtering
          </div>
        </ParallaxTick>
        <h2 className="font-display text-2xl font-extrabold text-ink">
          Cleaning funnel
        </h2>
        {insights ? (
          <div className="table-scroll-fade mt-4 rounded-[2px] border border-frame bg-surface">
            <table className="w-full min-w-[580px] border-collapse text-left text-sm">
              <thead className="border-b border-frame bg-subtle font-mono-spec text-[11px] uppercase tracking-[0.06em] text-ink-muted">
                <tr>
                  <th className="px-4 py-3">Step</th>
                  <th className="px-4 py-3 w-36">Retained</th>
                  <th className="px-4 py-3 text-right">Rows left</th>
                  <th className="px-4 py-3 text-right">Removed</th>
                  <th className="px-4 py-3 text-right">% raw</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {insights.cleaning_funnel.map((s) => (
                  <tr key={s.step}>
                    <td className="px-4 py-3 font-medium text-ink">{s.label}</td>
                    <td className="px-4 py-3">
                      <div className="h-2.5 w-full rounded-[1px] bg-subtle">
                        <div
                          className="h-full rounded-[1px] bg-accent"
                          style={{ width: `${Math.max(2, s.pct_of_raw)}%` }}
                        />
                      </div>
                    </td>
                    <td className="font-mono-spec px-4 py-3 text-right font-semibold">
                      {formatNumber(s.rows)}
                    </td>
                    <td className="font-mono-spec px-4 py-3 text-right text-danger">
                      {s.removed > 0 ? `−${formatNumber(s.removed)}` : "0"}
                    </td>
                    <td className="font-mono-spec px-4 py-3 text-right text-ink-muted">
                      {s.pct_of_raw.toFixed(1)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="mt-3 text-sm text-ink-muted">Loading cleaning counts…</p>
        )}

        {insights?.data_quality && (
          <dl className="mt-4 grid grid-cols-2 gap-px border border-hairline bg-hairline text-xs sm:grid-cols-4">
            <div className="bg-surface p-3.5">
              <dt className="text-ink-muted">Repeated listing IDs</dt>
              <dd className="font-mono-spec mt-1 text-base font-semibold text-ink">
                {formatNumber(insights.data_quality.repeated_ids_raw)}
              </dd>
            </div>
            <div className="bg-surface p-3.5">
              <dt className="text-ink-muted">Repeated VINs</dt>
              <dd className="font-mono-spec mt-1 text-base font-semibold text-ink">
                {formatNumber(insights.data_quality.repeated_vins_raw)}
              </dd>
            </div>
            <div className="bg-surface p-3.5">
              <dt className="text-ink-muted">MSRP converted from cents</dt>
              <dd className="font-mono-spec mt-1 text-base font-semibold text-ink">
                {formatNumber(insights.data_quality.msrp_cents_converted)}
              </dd>
            </div>
            <div className="bg-surface p-3.5">
              <dt className="text-ink-muted">Invalid check digits (reported)</dt>
              <dd className="font-mono-spec mt-1 text-base font-semibold text-ink">
                {formatNumber(insights.data_quality.wrong_vin_check_digit_raw)}
              </dd>
            </div>
          </dl>
        )}
      </RevealUp>

      {/* 17-feature schema */}
      <RevealUp as="section" className="mt-12">
        <BlueprintRule className="mb-6" />
        <h2 className="font-display text-2xl font-extrabold text-ink">
          Feature schema ({metrics?.features.length ?? 17} shared inputs)
        </h2>
        <p className="prose-measure mt-2 text-sm leading-relaxed text-ink-muted">
          Both training (<code className="font-mono-spec text-xs">ml/train.py</code>) and
          FastAPI inference (<code className="font-mono-spec text-xs">api/app/predictor.py</code>)
          import <code className="font-mono-spec text-xs">ml/features.py</code> directly,
          locking <code className="font-mono-spec text-xs">CAR_YEAR = {metrics?.car_year ?? 2026}</code>{" "}
          and applying <code className="font-mono-spec text-xs">log1p</code>/<code className="font-mono-spec text-xs">expm1</code>{" "}
          target scaling.
        </p>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-[2px] border border-frame bg-surface p-4">
            <div className="sticker-label mb-3">Numeric (6 — Median Imputed)</div>
            <div className="flex flex-wrap gap-2">
              {NUMERIC_FEATURES.map((f) => (
                <code
                  key={f}
                  className="font-mono-spec rounded-[2px] border border-hairline bg-subtle px-2 py-1 text-xs text-ink"
                >
                  {f}
                </code>
              ))}
            </div>
          </div>
          <div className="rounded-[2px] border border-frame bg-surface p-4">
            <div className="sticker-label mb-3">Categorical (11 — Target Encoded)</div>
            <div className="flex flex-wrap gap-2">
              {CATEGORICAL_FEATURES.map((f) => (
                <code
                  key={f}
                  className="font-mono-spec rounded-[2px] border border-hairline bg-subtle px-2 py-1 text-xs text-ink"
                >
                  {f}
                </code>
              ))}
            </div>
          </div>
        </div>
      </RevealUp>

      {/* Error bands */}
      {insights?.error_bands && (
        <RevealUp as="section" className="mt-12">
          <BlueprintRule className="mb-6" />
          <h2 className="font-display text-2xl font-extrabold text-ink">
            How the typical price range is calculated
          </h2>
          <p className="prose-measure mt-2 text-sm leading-relaxed text-ink-muted">
            Ranges come from empirical 15th-to-85th percentile test-set residuals
            inside each predicted price band ({insights.typical_range_percentiles.coverage_pct}% coverage).
          </p>
          <div className="table-scroll-fade mt-4 rounded-[2px] border border-frame bg-surface">
            <table className="w-full min-w-[540px] border-collapse text-left text-sm">
              <thead className="border-b border-frame bg-subtle font-mono-spec text-[11px] uppercase tracking-[0.06em] text-ink-muted">
                <tr>
                  <th className="px-4 py-3">Predicted band</th>
                  <th className="px-4 py-3 text-right">Test cars</th>
                  <th className="px-4 py-3 text-right">Band MAE</th>
                  <th className="px-4 py-3 text-right">P15 residual</th>
                  <th className="px-4 py-3 text-right">P85 residual</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {insights.error_bands.map((b) => (
                  <tr key={b.band}>
                    <td className="px-4 py-2.5 font-semibold text-ink">{b.band}</td>
                    <td className="font-mono-spec px-4 py-2.5 text-right">{formatNumber(b.count)}</td>
                    <td className="font-mono-spec px-4 py-2.5 text-right">{formatUsd(b.mae)}</td>
                    <td className="font-mono-spec px-4 py-2.5 text-right text-danger">
                      {formatUsd(b.p15)}
                    </td>
                    <td className="font-mono-spec px-4 py-2.5 text-right text-accent-text">
                      +{formatUsd(b.p85)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </RevealUp>
      )}

      {/* Limitations */}
      <RevealUp
        as="section"
        className="mt-12 rounded-[2px] border-2 border-frame bg-surface p-5 sm:p-6"
      >
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-5 w-5 shrink-0 text-danger" aria-hidden="true" />
          <h2 className="font-display text-xl font-extrabold text-ink">
            Known limitations
          </h2>
        </div>
        <ul className="prose-measure mt-4 list-disc space-y-2.5 pl-5 text-sm leading-relaxed text-ink-muted">
          <li>
            <strong className="text-ink">Advertised asking prices only:</strong>{" "}
            Listings reflect what dealers or sellers asked online, never final
            negotiated sale prices or certified appraisals.
          </li>
          <li>
            <strong className="text-ink">Single website, single snapshot:</strong>{" "}
            Records come from Cars.com at one point in time
            {insights?.date_snapshot.min_date && insights?.date_snapshot.max_date
              ? ` (${insights.date_snapshot.min_date})`
              : ""}
            . Regional supply shocks after that snapshot are not reflected.
          </li>
          <li>
            <strong className="text-ink">Noisy source labels:</strong> Some
            marketplace entries contain inaccurate tags (for example, certain
            front-wheel-drive cars listed as rear-wheel drive).
          </li>
          <li>
            <strong className="text-ink">Missing MSRP or VIN lowers precision:</strong>{" "}
            Vehicles entered without original MSRP or a 17-character VIN rely on
            make/model medians and broader category encodings.
          </li>
          <li>
            <strong className="text-ink">Fixed reference year:</strong>{" "}
            <code className="font-mono-spec rounded bg-subtle px-1 py-0.5 text-xs">
              CAR_YEAR = {metrics?.car_year ?? 2026}
            </code>{" "}
            keeps vehicle age calculations aligned with training so predictions
            do not drift over time.
          </li>
        </ul>
      </RevealUp>

      {/* Privacy & Attribution */}
      <RevealUp
        as="section"
        className="mt-8 rounded-[2px] border border-hairline bg-subtle p-5 sm:p-6"
      >
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 shrink-0 text-accent-text" aria-hidden="true" />
          <h2 className="font-display text-xl font-extrabold text-ink">
            Privacy &amp; CC BY 4.0 attribution
          </h2>
        </div>
        <p className="prose-measure mt-3 text-sm leading-relaxed text-ink-muted">
          Raw VINs, listing IDs, and seller ZIP codes from the dataset are never
          displayed. User-entered VIN and ZIP fields stay in memory solely to
          compute the 8-character VIN prefix and 3-digit ZIP region; neither is
          ever logged, stored, echoed in error responses, or placed in shareable
          links.
        </p>
        <p className="prose-measure mt-4 text-sm leading-relaxed text-ink-muted">
          Dataset:{" "}
          <a
            href="https://huggingface.co/datasets/KTHESAT/usa-used-car-market-cars-com"
            target="_blank"
            rel="noreferrer"
            className="font-semibold text-ink underline underline-offset-2"
          >
            USA Used Car Market Dataset (Cars.com 1.6M Listings with VINs)
          </a>{" "}
          by AutoMarketAPI (KTHESAT STUDIO), licensed under{" "}
          <a
            href="https://creativecommons.org/licenses/by/4.0/"
            target="_blank"
            rel="noreferrer"
            className="font-semibold text-ink underline underline-offset-2"
          >
            Creative Commons Attribution 4.0 International (CC BY 4.0)
          </a>
          . Modified via filtering, deduplication, feature engineering, and
          aggregation for educational estimation modeling.
        </p>
        <pre className="font-mono-spec mt-4 overflow-x-auto rounded-[2px] border border-hairline bg-surface p-3 text-xs text-ink-muted">
{`@dataset{automarketapi_usa_cars_com_2026,
  author       = {AutoMarketAPI (KTHESAT STUDIO)},
  title        = {KTHESAT/usa-used-car-market-cars-com — Structured Automotive Market Dataset},
  year         = {2026},
  publisher    = {Hugging Face},
  url          = {https://automarketapi.com/},
  howpublished = {\\url{https://huggingface.co/datasets/KTHESAT/usa-used-car-market-cars-com}}
}`}
        </pre>
      </RevealUp>

      {/* Academic Colophon */}
      <RevealUp as="section" className="mt-8">
        <ParallaxTick range={4} className="mb-2">
          <div className="font-mono-spec text-[10px] font-medium uppercase tracking-[0.12em] text-ink-muted">
            Colophon · Academic attribution
          </div>
        </ParallaxTick>
        <div
          id="colophon"
          className="rounded-[2px] border-2 border-frame bg-[#181D22] p-5 text-[#FAFBFC] sm:p-6"
        >
          <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
            <div className="flex w-full shrink-0 items-center border-b border-[#FAFBFC]/15 pb-4 sm:w-auto sm:self-stretch sm:border-b-0 sm:border-r sm:pb-0 sm:pr-6 sm:pt-1">
              <img
                src="/images/nsu-logo-on-dark.svg"
                alt="Novosibirsk State University logo"
                className="h-12 w-auto max-w-full object-contain sm:h-14"
              />
            </div>
            <div className="space-y-1.5">
              <div className="font-mono-spec text-[11px] font-medium uppercase tracking-[0.1em] text-[#A3ADB8]">
                Project Colophon
              </div>
              <h2 className="font-display text-2xl font-black text-[#FAFBFC]">
                Vivek Uraiti
              </h2>
              <p className="text-sm font-semibold text-[#F5C518]">
                Novosibirsk State University
              </p>
              <p className="prose-measure text-sm leading-relaxed text-[#CBD2D9]">
                Master&apos;s Project in Artificial Intelligence &amp; Big Data
                Analytics. Engineered end-to-end with Python 3.12, scikit-learn,
                LightGBM, FastAPI, Next.js (App Router), Tailwind CSS, Recharts,
                and Motion.
              </p>
            </div>
          </div>
        </div>
      </RevealUp>
    </div>
  );
}
