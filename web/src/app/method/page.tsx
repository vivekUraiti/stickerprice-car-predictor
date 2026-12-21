"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { AlertTriangle, ShieldCheck } from "lucide-react";
import { fetchInsights, fetchMetrics } from "@/lib/api";
import { useMarket } from "@/lib/MarketContext";
import { formatMoney, formatNumber } from "@/lib/format";
import type { InsightsData, MetricsData } from "@/lib/types";
import {
  BlueprintRule,
  KineticHeadline,
  KineticSubheading,
  ParallaxTick,
  RevealUp,
  StickyStackCard,
} from "@/components/motion";

const PipelineBlueprint3D = dynamic(
  () => import("@/components/three/PipelineBlueprint3D").then((mod) => mod.PipelineBlueprint3D),
  { ssr: false }
);

const US_NUMERIC_FEATURES = [
  "year",
  "vehicle_age",
  "mileage_miles",
  "miles_per_year",
  "msrp_usd",
  "msrp_missing",
];

const US_CATEGORICAL_FEATURES = [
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

const RU_NUMERIC_FEATURES = [
  "year",
  "vehicle_age",
  "listing_time",
  "mileage_km",
  "km_per_year",
  "engine_litres",
  "horsepower",
  "generation",
  "restyling",
  "needs_repair",
];

const RU_CATEGORICAL_FEATURES = [
  "brand",
  "name",
  "main_trim",
  "name_year",
  "name_listing_year",
  "fuel",
  "transmission",
  "drive",
  "steering",
  "color",
  "body_type",
  "city",
  "region",
];

export default function MethodPage() {
  const { market, isRussia } = useMarket();
  const [insights, setInsights] = useState<InsightsData | null>(null);
  const [metrics, setMetrics] = useState<MetricsData | null>(null);

  useEffect(() => {
    let active = true;
    setInsights(null);
    setMetrics(null);
    fetchInsights(market)
      .then((res) => {
        if (active) setInsights(res);
      })
      .catch(() => {});
    fetchMetrics(market)
      .then((res) => {
        if (active) setMetrics(res);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [market]);

  const numericFeatures = isRussia ? RU_NUMERIC_FEATURES : US_NUMERIC_FEATURES;
  const categoricalFeatures = isRussia
    ? RU_CATEGORICAL_FEATURES
    : US_CATEGORICAL_FEATURES;

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8 lg:py-14">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl">
          <KineticHeadline
            registrationTag={
              isRussia
                ? "ПТС DOSSIER 07 · RUSSIA PIPELINE & LIMITS"
                : "SPEC 07 · USA PIPELINE & LIMITS"
            }
            lines={[
              isRussia
                ? "Russia method & limits"
                : "USA method & limits",
            ]}
            waitForPreloader
            className="font-display text-3xl font-black tracking-[-0.035em] text-ink sm:text-5xl"
          />
          <KineticSubheading delay={0.16} waitForPreloader>
            <p className="prose-measure mt-3 text-base leading-relaxed text-ink-muted">
              {isRussia
                ? "Exact row counts after every Drom.ru cleaning rule, the isolated 23-feature Russian preprocessing module (ml/ru/features.py), empirical RUB residuals, LGPL-3.0 dataset credit, and known limitations."
                : "Exact row counts after every Cars.com cleaning rule, the isolated 17-feature USA preprocessing module (ml/us/features.py), privacy controls, CC BY 4.0 credit, and known limitations."}
            </p>
          </KineticSubheading>
        </div>

        <span className="font-mono-spec inline-flex w-fit items-center rounded-[2px] border border-frame bg-surface px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.07em] text-ink">
          {isRussia ? "ML/RU · 23 FEATURES" : "ML/US · 17 FEATURES"}
        </span>
      </div>
      <BlueprintRule thickness="strong" mountImmediate className="mt-5" />

      <PipelineBlueprint3D insights={insights} metrics={metrics} />

      {/* Cleaning funnel */}
      <StickyStackCard index={0} total={4} className="mt-10">
        <RevealUp as="section" className="rounded-[2px] bg-canvas">
          <ParallaxTick range={4} className="mb-1.5">
            <div className="font-mono-spec text-[10px] font-medium uppercase tracking-[0.12em] text-ink-muted">
              Stage 01 · Deterministic {isRussia ? "Drom.ru" : "Cars.com"} row filtering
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
              {isRussia ? (
                <>
                  <div className="bg-surface p-3.5">
                    <dt className="text-ink-muted">Raw Drom.ru adverts</dt>
                    <dd className="font-mono-spec mt-1 text-base font-semibold text-ink">
                      {formatNumber(insights.data_quality.raw_rows)}
                    </dd>
                  </div>
                  <div className="bg-surface p-3.5">
                    <dt className="text-ink-muted">Out-of-range km → NaN</dt>
                    <dd className="font-mono-spec mt-1 text-base font-semibold text-ink">
                      {formatNumber(
                        insights.data_quality.out_of_range_mileage_set_missing ?? 0
                      )}
                    </dd>
                  </div>
                  <div className="bg-surface p-3.5">
                    <dt className="text-ink-muted">Out-of-range litres → NaN</dt>
                    <dd className="font-mono-spec mt-1 text-base font-semibold text-ink">
                      {formatNumber(
                        insights.data_quality.out_of_range_engine_set_missing ?? 0
                      )}
                    </dd>
                  </div>
                  <div className="bg-surface p-3.5">
                    <dt className="text-ink-muted">Out-of-range hp → NaN</dt>
                    <dd className="font-mono-spec mt-1 text-base font-semibold text-ink">
                      {formatNumber(
                        insights.data_quality.out_of_range_hp_set_missing ?? 0
                      )}
                    </dd>
                  </div>
                </>
              ) : (
                <>
                  <div className="bg-surface p-3.5">
                    <dt className="text-ink-muted">Repeated listing IDs</dt>
                    <dd className="font-mono-spec mt-1 text-base font-semibold text-ink">
                      {formatNumber(insights.data_quality.repeated_ids_raw ?? 0)}
                    </dd>
                  </div>
                  <div className="bg-surface p-3.5">
                    <dt className="text-ink-muted">Repeated VINs</dt>
                    <dd className="font-mono-spec mt-1 text-base font-semibold text-ink">
                      {formatNumber(insights.data_quality.repeated_vins_raw ?? 0)}
                    </dd>
                  </div>
                  <div className="bg-surface p-3.5">
                    <dt className="text-ink-muted">MSRP converted from cents</dt>
                    <dd className="font-mono-spec mt-1 text-base font-semibold text-ink">
                      {formatNumber(insights.data_quality.msrp_cents_converted ?? 0)}
                    </dd>
                  </div>
                  <div className="bg-surface p-3.5">
                    <dt className="text-ink-muted">Invalid check digits</dt>
                    <dd className="font-mono-spec mt-1 text-base font-semibold text-ink">
                      {formatNumber(insights.data_quality.wrong_vin_check_digit_raw ?? 0)}
                    </dd>
                  </div>
                </>
              )}
            </dl>
          )}
        </RevealUp>
      </StickyStackCard>

      {/* Feature schema */}
      <RevealUp as="section" className="mt-12">
        <BlueprintRule className="mb-6" />
        <h2 className="font-display text-2xl font-extrabold text-ink">
          Feature schema ({metrics?.features.length ?? (isRussia ? 23 : 17)} isolated inputs)
        </h2>
        <p className="prose-measure mt-2 text-sm leading-relaxed text-ink-muted">
          {isRussia ? (
            <>
              Russian inference (<code className="font-mono-spec text-xs">api/app/predictor_ru.py</code>)
              imports <code className="font-mono-spec text-xs">ml/ru/features.py</code>{" "}
              exclusively, locking{" "}
              <code className="font-mono-spec text-xs">listing_date = &quot;2025-06-01&quot;</code>,
              kilometers (<code className="font-mono-spec text-xs">km</code>), and{" "}
              <code className="font-mono-spec text-xs">log1p</code>/
              <code className="font-mono-spec text-xs">expm1</code> rouble scaling. Zero USA
              constants (<code className="font-mono-spec text-xs">CAR_YEAR=2026</code>,{" "}
              <code className="font-mono-spec text-xs">msrp_usd</code>,{" "}
              <code className="font-mono-spec text-xs">vin_start</code>) touch Russian rows.
            </>
          ) : (
            <>
              USA training (<code className="font-mono-spec text-xs">ml/train.py</code>) and
              inference (<code className="font-mono-spec text-xs">api/app/predictor.py</code>)
              import <code className="font-mono-spec text-xs">ml/us/features.py</code>,
              locking <code className="font-mono-spec text-xs">CAR_YEAR = 2026</code>, miles,
              and <code className="font-mono-spec text-xs">log1p</code>/
              <code className="font-mono-spec text-xs">expm1</code> dollar scaling.
            </>
          )}
        </p>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-[2px] border border-frame bg-surface p-4">
            <div className="sticker-label mb-3">
              Numeric ({numericFeatures.length} — Median Imputed)
            </div>
            <div className="flex flex-wrap gap-2">
              {numericFeatures.map((f) => (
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
            <div className="sticker-label mb-3">
              Categorical ({categoricalFeatures.length} — Target Encoded)
            </div>
            <div className="flex flex-wrap gap-2">
              {categoricalFeatures.map((f) => (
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
            Empirical 70% price-band calipers ({isRussia ? "RUB" : "USD"})
          </h2>
          <p className="prose-measure mt-2 text-sm leading-relaxed text-ink-muted">
            Ranges come from empirical 15th-to-85th percentile test-set residuals
            inside each predicted {isRussia ? "rouble" : "dollar"} band (
            {insights.typical_range_percentiles.coverage_pct}% coverage).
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
                    <td className="font-mono-spec px-4 py-2.5 text-right">
                      {formatNumber(b.count)}
                    </td>
                    <td className="font-mono-spec px-4 py-2.5 text-right">
                      {formatMoney(b.mae, market)}
                    </td>
                    <td className="font-mono-spec px-4 py-2.5 text-right text-danger">
                      {formatMoney(b.p15, market)}
                    </td>
                    <td className="font-mono-spec px-4 py-2.5 text-right text-accent-text">
                      +{formatMoney(b.p85, market)}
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
            Known limitations ({isRussia ? "Russia Drom.ru" : "USA Cars.com"})
          </h2>
        </div>
        {isRussia ? (
          <ul className="prose-measure mt-4 list-disc space-y-2.5 pl-5 text-sm leading-relaxed text-ink-muted">
            <li>
              <strong className="text-ink">Advertised asking prices only:</strong>{" "}
              Drom.ru listings record seller asking prices in roubles, not confirmed
              negotiated transaction prices.
            </li>
            <li>
              <strong className="text-ink">Data ends in mid-2025:</strong> Live
              inference fixes <code className="font-mono-spec text-xs">listing_date = &quot;2025-06-01&quot;</code>{" "}
              and never extrapolates macro inflation or recycling-fee (утильсбор) changes
              after July 2025.
            </li>
            <li>
              <strong className="text-ink">Hidden VINs &amp; multi-label body types:</strong>{" "}
              Drom.ru masks full VINs and has no factory MSRP column; deduplication relies
              on URLs plus a 7-column vehicle signature, and some raw listings concatenate
              multiple body labels.
            </li>
            <li>
              <strong className="text-ink">Not directly comparable with USA USD errors:</strong>{" "}
              RUB and USD models cover separate countries, currencies, tax regimes, and
              fleet ages.
            </li>
          </ul>
        ) : (
          <ul className="prose-measure mt-4 list-disc space-y-2.5 pl-5 text-sm leading-relaxed text-ink-muted">
            <li>
              <strong className="text-ink">Advertised asking prices only:</strong>{" "}
              Listings reflect what dealers or sellers asked online, never final
              negotiated sale prices or certified appraisals.
            </li>
            <li>
              <strong className="text-ink">Single website, single snapshot:</strong>{" "}
              Records come from Cars.com at one point in time
              {insights?.date_snapshot.min_date
                ? ` (${insights.date_snapshot.min_date})`
                : ""}
              .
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
              keeps vehicle age calculations aligned with training.
            </li>
          </ul>
        )}
      </RevealUp>

      {/* Dual Dataset Attribution */}
      <RevealUp
        as="section"
        className="mt-8 rounded-[2px] border border-hairline bg-subtle p-5 sm:p-6"
      >
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 shrink-0 text-accent-text" aria-hidden="true" />
          <h2 className="font-display text-xl font-extrabold text-ink">
            Privacy &amp; dual-dataset attribution (CC BY 4.0 &amp; LGPL-3.0)
          </h2>
        </div>
        <p className="prose-measure mt-3 text-sm leading-relaxed text-ink-muted">
          Raw VINs, advert URLs, listing IDs, and seller ZIP codes are never
          displayed, logged, or stored. User-entered USA VIN and ZIP values stay
          in memory solely during single-request feature encoding and are stripped
          from validation errors and share URLs.
        </p>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-[2px] border border-hairline bg-surface p-4 text-xs leading-relaxed text-ink-muted">
            <div className="font-mono-spec font-bold uppercase text-ink">
              USA Dataset · CC BY 4.0
            </div>
            <p className="mt-1.5">
              <a
                href="https://huggingface.co/datasets/KTHESAT/usa-used-car-market-cars-com"
                target="_blank"
                rel="noreferrer"
                className="font-semibold text-ink underline underline-offset-2"
              >
                KTHESAT/usa-used-car-market-cars-com
              </a>{" "}
              by AutoMarketAPI (KTHESAT STUDIO), licensed under{" "}
              <a
                href="https://creativecommons.org/licenses/by/4.0/"
                target="_blank"
                rel="noreferrer"
                className="font-semibold text-ink underline underline-offset-2"
              >
                CC BY 4.0
              </a>
              .
            </p>
          </div>

          <div className="rounded-[2px] border border-hairline bg-surface p-4 text-xs leading-relaxed text-ink-muted">
            <div className="font-mono-spec font-bold uppercase text-ink">
              Russia Dataset · LGPL-3.0
            </div>
            <p className="mt-1.5">
              <a
                href="https://huggingface.co/datasets/zavzyatiy/cars_from_drom.ru_archive_2007-2025"
                target="_blank"
                rel="noreferrer"
                className="font-semibold text-ink underline underline-offset-2"
              >
                zavzyatiy/cars_from_drom.ru_archive_2007-2025
              </a>{" "}
              (Drom.ru archive 2007–2025), licensed under{" "}
              <a
                href="https://www.gnu.org/licenses/lgpl-3.0.en.html"
                target="_blank"
                rel="noreferrer"
                className="font-semibold text-ink underline underline-offset-2"
              >
                GNU LGPL-3.0
              </a>
              .
            </p>
          </div>
        </div>
      </RevealUp>

      {/* Academic Colophon (Vivek Uraiti + Official NSU Logo) */}
      <RevealUp as="section" className="mt-8">
        <ParallaxTick range={4} className="mb-2">
          <div className="font-mono-spec text-[10px] font-medium uppercase tracking-[0.12em] text-ink-muted">
            Colophon · Academic attribution
          </div>
        </ParallaxTick>
        <div
          id="colophon"
          style={{ backgroundColor: "var(--footer-bg)" }}
          className="rounded-[2px] border-2 border-frame p-5 text-[#FAFBFC] sm:p-6"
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
              <p
                style={{ color: isRussia ? "#F59E0B" : "#F5C518" }}
                className="text-sm font-semibold"
              >
                Novosibirsk State University
              </p>
              <p className="prose-measure text-sm leading-relaxed text-[#CBD2D9]">
                Master&apos;s Project in Artificial Intelligence &amp; Big Data
                Analytics. Dual-market USA &amp; Russia automotive pricing system
                engineered with Python 3.12, scikit-learn, LightGBM, FastAPI,
                Next.js (App Router), Tailwind CSS, Recharts, and Motion.
              </p>
            </div>
          </div>
        </div>
      </RevealUp>
    </div>
  );
}
