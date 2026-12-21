"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { fetchInsights, fetchMetrics } from "@/lib/api";
import { formatNumber, formatUsd } from "@/lib/format";
import type { InsightsData, MetricsData } from "@/lib/types";
import { HeroEstimator } from "@/components/forms/HeroEstimator";
import { ScrollTypeBand } from "@/components/story/ScrollTypeBand";
import { StaticStoryFallback } from "@/components/story/StaticStoryFallback";
import { BlueprintRule, ParallaxTick, RevealUp } from "@/components/motion";

const PinnedCanvasStory = dynamic(
  () =>
    import("@/components/story/PinnedCanvasStory").then((mMod) => mMod.PinnedCanvasStory),
  {
    ssr: false,
    loading: () => <StaticStoryFallback insights={null} metrics={null} />,
  }
);

export function HomeClient() {
  const [insights, setInsights] = useState<InsightsData | null>(null);
  const [metrics, setMetrics] = useState<MetricsData | null>(null);

  useEffect(() => {
    fetchInsights().then(setInsights).catch(() => {});
    fetchMetrics().then(setMetrics).catch(() => {});
  }, []);

  const cleanRows = insights?.data_quality?.clean_rows;
  const filterSteps =
    insights && insights.cleaning_funnel.length > 1
      ? insights.cleaning_funnel.length - 1
      : null;

  return (
    <div>
      <HeroEstimator />

      <ScrollTypeBand text="REAL LISTINGS · EMPIRICAL ERROR BANDS · ZERO INVENTED NUMBERS" />

      <PinnedCanvasStory insights={insights} metrics={metrics} />

      {/* Grounded real-metrics ledger */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-16 lg:px-8">
        <ParallaxTick range={6} className="mb-2">
          <div className="font-mono-spec text-[11px] font-medium uppercase tracking-[0.12em] text-ink-muted">
            Model verification · held-out test split
          </div>
        </ParallaxTick>
        <div className="flex flex-wrap items-end justify-between gap-4 pb-4">
          <h2 className="font-display text-2xl font-black tracking-[-0.03em] text-ink sm:text-4xl">
            Verified model snapshot
          </h2>
          <Link
            href="/model"
            className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-accent-text hover:underline underline-offset-4"
          >
            Inspect full evaluation <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
        <BlueprintRule thickness="strong" />

        <dl className="grid grid-cols-1 divide-y divide-hairline sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
          <RevealUp index={0} className="py-6 sm:px-5 sm:first:pl-0">
            <dt className="sticker-label">
              Test R² (Target {metrics ? metrics.target_r2.toFixed(2) : "—"})
            </dt>
            <dd className="font-mono-spec mt-2 text-3xl font-semibold text-ink">
              {metrics ? metrics.test_scores.R2.toFixed(4) : "—"}
            </dd>
            <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
              {metrics
                ? metrics.target_reached
                  ? `Reached ${metrics.target_r2.toFixed(2)} target on ${formatNumber(metrics.split.test_rows)} held-out cars.`
                  : `Below ${metrics.target_r2.toFixed(2)} target on held-out test split.`
                : "Loading metrics…"}
            </p>
          </RevealUp>
          <RevealUp index={1} className="py-6 sm:px-5">
            <dt className="sticker-label">Test MAE</dt>
            <dd className="font-mono-spec mt-2 text-3xl font-semibold text-ink">
              {metrics ? formatUsd(metrics.test_scores.MAE) : "—"}
            </dd>
            <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
              Average absolute dollar error across the test split.
            </p>
          </RevealUp>
          <RevealUp index={2} className="py-6 sm:px-5">
            <dt className="sticker-label">Winning Model</dt>
            <dd className="font-display mt-2 text-2xl font-black text-ink">
              {metrics ? metrics.winner : "—"}
            </dd>
            <p className="font-mono-spec mt-1.5 text-xs text-ink-muted">
              {metrics ? metrics.final_model_class : "Loading…"}
            </p>
          </RevealUp>
          <RevealUp index={3} className="py-6 sm:px-5 sm:last:pr-0">
            <dt className="sticker-label">Clean Cars Used</dt>
            <dd className="font-mono-spec mt-2 text-3xl font-semibold text-ink">
              {cleanRows !== undefined ? formatNumber(cleanRows) : "—"}
            </dd>
            <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
              Unique VINs kept after {filterSteps ?? "all"} cleaning steps.
            </p>
          </RevealUp>
        </dl>
        <BlueprintRule />

        {/* Direct route index (editorial ruled list) */}
        <div className="mt-12">
          <BlueprintRule />
          {[
            {
              idx: "01",
              href: "/estimate",
              title: "Full 3-step estimator",
              desc: "Add trim, drivetrain, body type, MSRP, or optional private VIN and ZIP.",
            },
            {
              idx: "02",
              href: "/what-if",
              title: "What-If depreciation curves",
              desc: "Slide mileage or model year to measure price sensitivity in real time.",
            },
            {
              idx: "03",
              href: "/compare",
              title: "Side-by-side comparison",
              desc: "Put up to three used cars on one Monroney ledger and read exact price gaps.",
            },
            {
              idx: "04",
              href: "/insights",
              title: "Market insights",
              desc: "Distribution, age and mileage medians, top makes, and raw missing-data rates.",
            },
            {
              idx: "05",
              href: "/method",
              title: "Method, funnel & limits",
              desc: "Exact cleaning counts, 17-feature specification, privacy rules, and CC BY 4.0 credit.",
            },
          ].map((item, idx) => (
            <RevealUp key={item.href} index={idx}>
              <Link
                href={item.href}
                className="group flex min-h-14 flex-col justify-between gap-2 py-5 transition-colors hover:bg-subtle/70 sm:flex-row sm:items-center sm:px-3"
              >
                <div className="flex items-start gap-4">
                  <span className="font-mono-spec mt-1 text-xs font-medium text-ink-muted">
                    {item.idx}
                  </span>
                  <div>
                    <div className="font-display text-lg font-bold text-ink group-hover:text-accent-text">
                      {item.title}
                    </div>
                    <p className="prose-measure text-sm text-ink-muted">{item.desc}</p>
                  </div>
                </div>
                <ArrowRight
                  className="ml-8 h-5 w-5 shrink-0 text-ink-muted transition-transform group-hover:translate-x-1 group-hover:text-ink sm:ml-0"
                  aria-hidden="true"
                />
              </Link>
              <BlueprintRule delay={idx * 0.04} />
            </RevealUp>
          ))}
        </div>
      </section>
    </div>
  );
}
