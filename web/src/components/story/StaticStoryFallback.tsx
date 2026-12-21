"use client";

import { useMarket } from "@/lib/MarketContext";
import { formatMoney, formatNumber } from "@/lib/format";
import type { InsightsData, MetricsData } from "@/lib/types";

interface StaticStoryFallbackProps {
  insights: InsightsData | null;
  metrics: MetricsData | null;
}

export function StaticStoryFallback({ insights, metrics }: StaticStoryFallbackProps) {
  const { market, isRussia } = useMarket();
  const funnel = insights?.cleaning_funnel ?? [];
  const rawRows = funnel[0]?.rows;
  const cleanRows = funnel[funnel.length - 1]?.rows;
  const featCount = metrics?.features?.length ?? (isRussia ? 23 : 17);
  const samplePrice = isRussia
    ? insights?.sample_car_check?.estimated_price_rub
    : insights?.sample_car_check?.estimated_price_usd;

  const cards = [
    {
      num: "01",
      title: isRussia ? "Raw Drom.ru archive" : "Raw Cars.com listings",
      val: rawRows ? `${formatNumber(rawRows)} rows` : "Loading…",
    },
    {
      num: "02",
      title: "Cleaned unique vehicles",
      val: cleanRows ? `${formatNumber(cleanRows)} kept` : "Loading…",
    },
    {
      num: "03",
      title: "Engineered features",
      val: `${featCount} model inputs`,
    },
    {
      num: "04",
      title: "Calibrated estimate",
      val:
        samplePrice !== undefined
          ? formatMoney(samplePrice, market)
          : metrics
            ? `R² ${metrics.test_scores.R2.toFixed(4)}`
            : "Ready",
    },
  ];

  return (
    <section
      aria-label="Pipeline summary"
      className="border-y border-hairline bg-subtle/40 py-10"
    >
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-4 px-4 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:px-8">
        {cards.map((c) => (
          <div
            key={c.num}
            className="rounded-[2px] border border-frame bg-surface p-4"
          >
            <div className="font-mono-spec text-xs font-bold text-accent-text">
              {c.num}
            </div>
            <div className="mt-1 text-xs uppercase tracking-[0.06em] text-ink-muted">
              {c.title}
            </div>
            <div className="font-mono-spec mt-2 text-xl font-bold text-ink">
              {c.val}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
