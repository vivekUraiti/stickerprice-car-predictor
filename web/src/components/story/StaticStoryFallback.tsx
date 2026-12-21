import { formatNumber, formatUsd } from "@/lib/format";
import type { InsightsData, MetricsData } from "@/lib/types";

interface StaticStoryFallbackProps {
  insights: InsightsData | null;
  metrics: MetricsData | null;
}

export function StaticStoryFallback({ insights, metrics }: StaticStoryFallbackProps) {
  const funnel = insights?.cleaning_funnel ?? [];
  const raw = funnel[0]?.rows;
  const clean = funnel[funnel.length - 1]?.rows;
  const removed = raw !== undefined && clean !== undefined ? Math.max(0, raw - clean) : undefined;
  const filterCount = funnel.length > 1 ? funnel.length - 1 : undefined;
  const featureCount = metrics?.features?.length;
  const modelCount = metrics?.leaderboard?.length;
  const samplePrice = insights?.sample_car_check?.estimated_price_usd;

  const steps = [
    {
      index: "01",
      title: "Raw Cars.com listings",
      stat: raw !== undefined ? `${formatNumber(raw)} rows` : "Loading dataset…",
      body: "Unfiltered marketplace rows before removing new inventory, outliers, duplicates, or malformed VINs.",
    },
    {
      index: "02",
      title: "Cleaning funnel",
      stat:
        clean !== undefined && removed !== undefined
          ? `${formatNumber(clean)} kept (${formatNumber(removed)} dropped)`
          : "Loading counts…",
      body: `${filterCount ?? "Sequential"} notebook filters keep used cars priced $1k–$250k, year ≥ 1990, mileage 1–400k, and unique valid 17-character VINs.`,
    },
    {
      index: "03",
      title: `${featureCount ?? "Engineered"} model features`,
      stat: `CAR_YEAR = ${metrics?.car_year ?? 2026}`,
      body: "Six numeric signals plus target-encoded vehicle labels, trim, 8-character VIN prefix, and 3-digit ZIP region.",
    },
    {
      index: "04",
      title: `${modelCount ? `${modelCount} competing models` : "Competing models"}`,
      stat: metrics ? `Winner: ${metrics.winner}` : "Loading leaderboard…",
      body: "Benchmarked on the same 200,000-row training sample and scored on the untouched 15% validation split.",
    },
    {
      index: "05",
      title: "One sticker estimate",
      stat: samplePrice !== undefined ? `Camry SE: ${formatUsd(samplePrice)}` : "expm1 to USD",
      body: "Predictions reverse log1p pricing back to USD and pair the estimate with empirical 70% test-set error bands.",
    },
  ];

  return (
    <section
      aria-label="How raw listings become an estimate"
      className="border-y border-hairline bg-subtle/50 py-14 sm:py-16"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <h2 className="font-display text-2xl font-extrabold tracking-[-0.03em] text-ink sm:text-4xl">
          How raw listings become one sticker price
        </h2>
        <div className="mt-8 grid grid-cols-1 gap-px border border-hairline bg-hairline sm:grid-cols-2 lg:grid-cols-5">
          {steps.map((s) => (
            <div key={s.index} className="bg-surface p-5">
              <div className="font-mono-spec text-[11px] font-medium text-ink-muted">
                STEP {s.index}
              </div>
              <div className="font-display mt-1 text-base font-bold text-ink">
                {s.title}
              </div>
              <div className="font-mono-spec mt-2 text-base font-semibold text-accent-text">
                {s.stat}
              </div>
              <p className="mt-2 text-sm leading-relaxed text-ink-muted">{s.body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
