"use client";

import { Suspense, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { fetchInsights, fetchMetrics } from "@/lib/api";
import { useMarket } from "@/lib/MarketContext";
import { formatMoney, formatNumber } from "@/lib/format";
import { withMarketHref } from "@/lib/share";
import type { InsightsData, MetricsData } from "@/lib/types";
import { HeroEstimator } from "@/components/forms/HeroEstimator";
import { RussiaPassportEstimator } from "@/components/forms/RussiaPassportEstimator";
import { StaticStoryFallback } from "@/components/story/StaticStoryFallback";
import {
  BlueprintRule,
  KineticRibbon,
  ParallaxTick,
  RevealUp,
  StickyStackCard,
} from "@/components/motion";

const ScrollStoryCanvas2D = dynamic(
  () =>
    import("@/components/story/ScrollStoryCanvas2D").then(
      (mMod) => mMod.ScrollStoryCanvas2D
    ),
  {
    ssr: false,
    loading: () => <StaticStoryFallback insights={null} metrics={null} />,
  }
);

export function HomeClient() {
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

  const cleanRows = insights?.data_quality?.clean_rows;
  const filterSteps =
    insights && insights.cleaning_funnel.length > 1
      ? insights.cleaning_funnel.length - 1
      : null;

  const routeCards = isRussia
    ? [
        {
          idx: "01",
          href: "/estimate",
          title: "Full ПТС Technical Spec Passport",
          desc: "Configure Russian brand, model, year, km, engine litres, hp, steering side, region/city, trim, and repair flag.",
        },
        {
          idx: "02",
          href: "/what-if",
          title: "Kilometer & year depreciation curves (₽)",
          desc: "Sweep odometer kilometers (10k–350k km) or production year (1985–2025) with 70% rouble error bands.",
        },
        {
          idx: "03",
          href: "/compare",
          title: "Side-by-side Russia market comparison",
          desc: "Compare up to three Russian-market vehicles in RUB across regions, powertrains, and LHD/RHD steering.",
        },
        {
          idx: "04",
          href: "/insights",
          title: "Drom.ru (2007–2025) market insights",
          desc: "19-year rouble price surge, kilometer bands, regional price disparities, steering split, and missingness.",
        },
        {
          idx: "05",
          href: "/method",
          title: "23-feature pipeline, funnel & LGPL-3.0 credit",
          desc: "Exact cleaning counts, 2025-06-01 benchmark date, P15–P85 rouble residuals, and known limitations.",
        },
      ]
    : [
        {
          idx: "01",
          href: "/estimate",
          title: "Full 3-step Monroney estimator",
          desc: "Add trim, drivetrain, body type, MSRP, or optional private 17-char VIN and 5-digit US ZIP.",
        },
        {
          idx: "02",
          href: "/what-if",
          title: "What-If depreciation curves ($)",
          desc: "Slide mileage in miles or model year to measure USD price sensitivity in real time.",
        },
        {
          idx: "03",
          href: "/compare",
          title: "Side-by-side Monroney comparison",
          desc: "Put up to three USA used cars on one ledger and read exact USD price gaps.",
        },
        {
          idx: "04",
          href: "/insights",
          title: "Cars.com USA market insights",
          desc: "USD price distribution, age and mileage medians, top makes, and raw missing-data rates.",
        },
        {
          idx: "05",
          href: "/method",
          title: "Method, funnel & CC BY 4.0 credit",
          desc: "Exact cleaning counts, 17-feature specification, privacy rules, and Cars.com attribution.",
        },
      ];

  return (
    <div>
      {isRussia ? (
        <Suspense
          fallback={
            <div className="mx-auto max-w-7xl px-4 py-12 font-mono-spec text-sm text-ink-muted">
              Loading ПТС Technical Spec Passport…
            </div>
          }
        >
          <RussiaPassportEstimator mode="hero" />
        </Suspense>
      ) : (
        <HeroEstimator />
      )}

      <KineticRibbon insights={insights} metrics={metrics} />

      <ScrollStoryCanvas2D insights={insights} metrics={metrics} />

      {/* Grounded real-metrics ledger */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-16 lg:px-8">
        <ParallaxTick range={6} className="mb-2">
          <div className="font-mono-spec text-[11px] font-medium uppercase tracking-[0.12em] text-ink-muted">
            {isRussia
              ? "Russia Drom.ru verification · held-out 15% test split"
              : "USA Cars.com verification · held-out 15% test split"}
          </div>
        </ParallaxTick>
        <div className="flex flex-wrap items-end justify-between gap-4 pb-4">
          <h2 className="font-display text-2xl font-black tracking-[-0.03em] text-ink sm:text-4xl">
            Verified {isRussia ? "Russia" : "USA"} model snapshot
          </h2>
          <Link
            href={withMarketHref("/model", market)}
            className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-accent-text hover:underline underline-offset-4"
          >
            Inspect full evaluation <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
        <BlueprintRule thickness="strong" />

        <dl className="grid grid-cols-1 divide-y divide-hairline sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
          <RevealUp index={0} className="py-6 sm:px-5 sm:first:pl-0">
            <dt className="sticker-label">
              Test R² (Target {metrics ? metrics.target_r2.toFixed(2) : "0.90"})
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
            <dt className="sticker-label">
              Test MAE ({isRussia ? "RUB" : "USD"})
            </dt>
            <dd className="font-mono-spec mt-2 text-3xl font-semibold text-ink">
              {metrics ? formatMoney(metrics.test_scores.MAE, market) : "—"}
            </dd>
            <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
              {isRussia && metrics?.test_scores.MdAPE !== undefined
                ? `Average rouble error (Median APE: ${metrics.test_scores.MdAPE.toFixed(2)}%).`
                : `Average absolute ${isRussia ? "rouble" : "dollar"} error across the test split.`}
            </p>
          </RevealUp>
          <RevealUp index={2} className="py-6 sm:px-5">
            <dt className="sticker-label">Winning Model</dt>
            <dd className="font-display mt-2 text-2xl font-black text-ink">
              {metrics ? metrics.winner : "—"}
            </dd>
            <p className="font-mono-spec mt-1.5 text-xs text-ink-muted">
              {metrics
                ? `${metrics.final_model_class} · ${
                    metrics.final_model_params?.n_estimators ?? ""
                  } trees`
                : "Loading…"}
            </p>
          </RevealUp>
          <RevealUp index={3} className="py-6 sm:px-5 sm:last:pr-0">
            <dt className="sticker-label">Clean Cars Used</dt>
            <dd className="font-mono-spec mt-2 text-3xl font-semibold text-ink">
              {cleanRows !== undefined ? formatNumber(cleanRows) : "—"}
            </dd>
            <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
              {isRussia
                ? `Deduplicated Drom.ru listings after ${filterSteps ?? 5} cleaning steps.`
                : `Unique VINs kept after ${filterSteps ?? 6} cleaning steps.`}
            </p>
          </RevealUp>
        </dl>
        <BlueprintRule />

        {/* Mobile-first sticky stacking route cards */}
        <div className="mt-12 space-y-3 md:space-y-0">
          <BlueprintRule className="hidden md:block" />
          {routeCards.map((item, idx) => (
            <StickyStackCard key={item.href} index={idx} total={routeCards.length}>
              <div className="rounded-[2px] border border-hairline bg-surface md:rounded-none md:border-0 md:bg-transparent">
                <Link
                  href={withMarketHref(item.href, market)}
                  className="group flex min-h-14 flex-col justify-between gap-2 p-4 transition-colors hover:bg-subtle/70 sm:flex-row sm:items-center md:px-3 md:py-5"
                >
                  <div className="flex items-start gap-4">
                    <span className="font-mono-spec mt-1 text-xs font-bold text-accent-text">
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
                <BlueprintRule className="hidden md:block" />
              </div>
            </StickyStackCard>
          ))}
        </div>
      </section>
    </div>
  );
}
