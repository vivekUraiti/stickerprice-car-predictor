"use client";

import { useEffect, useState } from "react";
import { m, useReducedMotion } from "motion/react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { fetchInsights } from "@/lib/api";
import { formatNumber, formatUsd, formatUsdCompact } from "@/lib/format";
import type { InsightsData } from "@/lib/types";

export default function InsightsPage() {
  const reduced = useReducedMotion();
  const [data, setData] = useState<InsightsData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [makeMode, setMakeMode] = useState<"min_500_listings" | "all" | "most_common">(
    "min_500_listings"
  );

  useEffect(() => {
    fetchInsights()
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load insights."));
  }, []);

  if (error) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-16">
        <p role="alert" className="rounded-[2px] border border-danger p-4 text-sm text-danger">
          {error}
        </p>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-16 text-sm text-ink-muted">
        Loading market insights…
      </div>
    );
  }

  const summary = data.price_summary;
  const skew = summary.mean - summary.median;
  const age0 = data.price_by_age.find((a) => a.age === 0) ?? data.price_by_age[0];
  const age5 = data.price_by_age.find((a) => a.age === 5);
  const age10 = data.price_by_age.find((a) => a.age === 10);
  const drop5Pct =
    age0 && age5 && age0.median_price > 0
      ? Math.round(((age0.median_price - age5.median_price) / age0.median_price) * 100)
      : null;

  const lowMi = data.price_by_mileage_band[0];
  const midMi = data.price_by_mileage_band.find((b) => b.min_miles >= 45000);
  const highMi = data.price_by_mileage_band.find((b) => b.min_miles >= 100000);

  const activeMakes = data.top_makes[makeMode];
  const topMake = activeMakes[0];
  const topMissing = data.missing_values[0];
  const secondMissing = data.missing_values[1];

  const cardMotion = reduced
    ? {}
    : {
        initial: { opacity: 0, y: 12 },
        whileInView: { opacity: 1, y: 0 },
        viewport: { once: true, amount: 0.15 },
        transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] as const },
      };

  const tooltipStyle = {
    backgroundColor: "var(--bg-surface)",
    borderColor: "var(--border-strong)",
    borderRadius: "2px",
    fontSize: "12px",
    fontFamily: "var(--font-ibm-mono), monospace",
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8 lg:py-14">
      <div className="max-w-2xl border-b-2 border-frame pb-5">
        <h1 className="font-display text-3xl font-black tracking-[-0.035em] text-ink sm:text-5xl">
          Market insights
        </h1>
        <p className="prose-measure mt-3 text-base leading-relaxed text-ink-muted">
          Aggregate statistics computed strictly from the cleaned Cars.com
          training split ({" "}
          <span className="font-mono-spec font-semibold text-ink">
            {formatNumber(summary.count)}
          </span>{" "}
          vehicles). No raw VINs, listing IDs, or seller ZIP codes leave the
          pipeline.
        </p>
      </div>

      {/* Price distribution */}
      <m.section
        {...cardMotion}
        className="mt-8 rounded-[2px] border border-frame bg-surface p-4 sm:mt-10 sm:p-6"
      >
        <h2 className="font-display text-xl font-extrabold text-ink">
          Advertised price distribution
        </h2>
        <p className="prose-measure mt-1.5 text-sm leading-relaxed text-ink-muted">
          The median listing asks{" "}
          <strong className="font-mono-spec text-ink">{formatUsd(summary.median)}</strong>{" "}
          (middle half: {formatUsd(summary.p25)}–{formatUsd(summary.p75)}). High-end
          cars pull the mean{" "}
          <span className="font-mono-spec text-ink">{formatUsd(skew)}</span> higher
          to {formatUsd(summary.mean)}, with{" "}
          <span className="font-mono-spec text-ink">
            {formatNumber(data.price_histogram.overflow_count)}
          </span>{" "}
          listings above {formatUsdCompact(data.price_histogram.cap_usd)}. That
          right skew is why the model trains on <code className="font-mono-spec">log1p(price)</code>.
        </p>
        <div className="mt-5 h-[260px] w-full sm:h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data.price_histogram.bins} margin={{ left: -4, right: 8 }}>
              <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="2 2" vertical={false} />
              <XAxis
                dataKey="label"
                stroke="var(--ink-secondary)"
                fontSize={10}
                minTickGap={24}
                style={{ fontFamily: "var(--font-ibm-mono), monospace" }}
              />
              <YAxis
                stroke="var(--ink-secondary)"
                fontSize={10}
                tickFormatter={(v) => formatNumber(Number(v))}
                width={52}
                style={{ fontFamily: "var(--font-ibm-mono), monospace" }}
              />
              <Tooltip
                formatter={(v) => [formatNumber(Number(v)), "Listings"]}
                labelFormatter={(_, payload) => {
                  const row = payload?.[0]?.payload;
                  return row ? `${formatUsd(row.bin_start)} – ${formatUsd(row.bin_end)}` : "";
                }}
                contentStyle={tooltipStyle}
              />
              <Bar dataKey="count" fill="var(--accent-primary)" isAnimationActive={!reduced} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </m.section>

      {/* Age and Mileage */}
      <div className="mt-6 grid grid-cols-1 gap-6 sm:mt-8 lg:grid-cols-2 lg:gap-8">
        <m.section
          {...cardMotion}
          className="rounded-[2px] border border-frame bg-surface p-4 sm:p-6"
        >
          <h2 className="font-display text-xl font-extrabold text-ink">
            Median price by vehicle age
          </h2>
          <p className="prose-measure mt-1.5 text-sm leading-relaxed text-ink-muted">
            {age0 && age5
              ? `At age ${age0.age} (${age0.year}) the median advertised price is ${formatUsd(age0.median_price)}. By age 5 (${age5.year}) it drops to ${formatUsd(age5.median_price)}${drop5Pct !== null ? ` (−${drop5Pct}%)` : ""}${age10 ? `, and by age 10 (${age10.year}) to ${formatUsd(age10.median_price)}` : ""}.`
              : "Median advertised price across model ages."}
          </p>
          <div className="mt-5 h-[250px] w-full sm:h-[280px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.price_by_age} margin={{ left: -4, right: 10 }}>
                <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="2 2" />
                <XAxis
                  dataKey="age"
                  stroke="var(--ink-secondary)"
                  fontSize={10}
                  minTickGap={18}
                  style={{ fontFamily: "var(--font-ibm-mono), monospace" }}
                />
                <YAxis
                  stroke="var(--ink-secondary)"
                  fontSize={10}
                  tickFormatter={(v) => formatUsdCompact(Number(v))}
                  width={52}
                  style={{ fontFamily: "var(--font-ibm-mono), monospace" }}
                />
                <Tooltip
                  formatter={(v) => [formatUsd(Number(v)), "Median price"]}
                  labelFormatter={(v) => `Age ${v} yrs`}
                  contentStyle={tooltipStyle}
                />
                <Line
                  type="monotone"
                  dataKey="median_price"
                  stroke="var(--accent-primary)"
                  strokeWidth={2.5}
                  dot={{ r: 2 }}
                  isAnimationActive={!reduced}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </m.section>

        <m.section
          {...cardMotion}
          className="rounded-[2px] border border-frame bg-surface p-4 sm:p-6"
        >
          <h2 className="font-display text-xl font-extrabold text-ink">
            Median price by mileage band
          </h2>
          <p className="prose-measure mt-1.5 text-sm leading-relaxed text-ink-muted">
            {lowMi && midMi && highMi
              ? `Low-mileage cars (${lowMi.label} mi) ask ${formatUsd(lowMi.median_price)}, dipping to ${formatUsd(midMi.median_price)} at ${midMi.label} mi and ${formatUsd(highMi.median_price)} once past 100k miles.`
              : "Median advertised price grouped by odometer band."}
          </p>
          <div className="mt-5 h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data.price_by_mileage_band}
                layout="vertical"
                margin={{ left: 6, right: 12 }}
              >
                <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="2 2" horizontal={false} />
                <XAxis
                  type="number"
                  stroke="var(--ink-secondary)"
                  fontSize={10}
                  tickFormatter={(v) => formatUsdCompact(Number(v))}
                  style={{ fontFamily: "var(--font-ibm-mono), monospace" }}
                />
                <YAxis
                  type="category"
                  dataKey="label"
                  stroke="var(--ink-secondary)"
                  fontSize={10}
                  width={68}
                  style={{ fontFamily: "var(--font-ibm-mono), monospace" }}
                />
                <Tooltip
                  formatter={(v) => [formatUsd(Number(v)), "Median price"]}
                  contentStyle={tooltipStyle}
                />
                <Bar dataKey="median_price" fill="var(--ink-primary)" isAnimationActive={!reduced} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </m.section>
      </div>

      {/* Top makes & Missing data */}
      <div className="mt-6 grid grid-cols-1 gap-6 sm:mt-8 lg:grid-cols-2 lg:gap-8">
        <m.section
          {...cardMotion}
          className="rounded-[2px] border border-frame bg-surface p-4 sm:p-6"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="font-display text-xl font-extrabold text-ink">
              Top makes by median price
            </h2>
            <div className="flex flex-wrap rounded-[2px] border border-hairline bg-subtle p-1 text-xs">
              {[
                { key: "min_500_listings", label: "500+" },
                { key: "all", label: "All" },
                { key: "most_common", label: "Volume" },
              ].map((tab) => {
                const active = makeMode === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setMakeMode(tab.key as typeof makeMode)}
                    className={`relative min-h-9 rounded-[2px] px-3 font-semibold transition-colors ${
                      active ? "text-canvas" : "text-ink-muted hover:text-ink"
                    }`}
                  >
                    {active && (
                      <m.span
                        layoutId="insights-make-tab"
                        transition={
                          reduced
                            ? { duration: 0 }
                            : { type: "spring", stiffness: 420, damping: 34 }
                        }
                        className="absolute inset-0 rounded-[2px] bg-ink"
                      />
                    )}
                    <span className="relative z-10">{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
          <p className="prose-measure mt-2 text-sm leading-relaxed text-ink-muted">
            {topMake
              ? `${topMake.make} leads this view at a median advertised price of ${formatUsd(topMake.median_price)} across ${formatNumber(topMake.count)} training listings.`
              : ""}
          </p>
          <div className="mt-4 h-[340px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={activeMakes} layout="vertical" margin={{ left: 6, right: 12 }}>
                <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="2 2" horizontal={false} />
                <XAxis
                  type="number"
                  stroke="var(--ink-secondary)"
                  fontSize={10}
                  tickFormatter={(v) => formatUsdCompact(Number(v))}
                  style={{ fontFamily: "var(--font-ibm-mono), monospace" }}
                />
                <YAxis
                  type="category"
                  dataKey="make"
                  stroke="var(--ink-secondary)"
                  fontSize={10}
                  width={90}
                  style={{ fontFamily: "var(--font-ibm-mono), monospace" }}
                />
                <Tooltip
                  formatter={(v) => [formatUsd(Number(v)), "Median price"]}
                  contentStyle={tooltipStyle}
                />
                <Bar dataKey="median_price" fill="var(--accent-primary)" isAnimationActive={!reduced} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </m.section>

        <m.section
          {...cardMotion}
          className="rounded-[2px] border border-frame bg-surface p-4 sm:p-6"
        >
          <h2 className="font-display text-xl font-extrabold text-ink">
            Missing data in raw listings (%)
          </h2>
          <p className="prose-measure mt-2 text-sm leading-relaxed text-ink-muted">
            {topMissing && secondMissing
              ? `${topMissing.column} (${topMissing.missing_pct.toFixed(1)}%) and ${secondMissing.column} (${secondMissing.missing_pct.toFixed(1)}%) leave the largest gaps after converting hidden blanks, "Unknown", and MSRP = 0 to null—explaining why missing MSRP falls back to train-only make+model medians.`
              : "Missing percentage across raw columns before cleaning."}
          </p>
          <div className="mt-4 h-[340px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.missing_values} layout="vertical" margin={{ left: 6, right: 12 }}>
                <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="2 2" horizontal={false} />
                <XAxis
                  type="number"
                  domain={[0, 100]}
                  stroke="var(--ink-secondary)"
                  fontSize={10}
                  tickFormatter={(v) => `${v}%`}
                  style={{ fontFamily: "var(--font-ibm-mono), monospace" }}
                />
                <YAxis
                  type="category"
                  dataKey="column"
                  stroke="var(--ink-secondary)"
                  fontSize={10}
                  width={102}
                  style={{ fontFamily: "var(--font-ibm-mono), monospace" }}
                />
                <Tooltip
                  formatter={(v) => [`${Number(v).toFixed(2)}%`, "Missing"]}
                  contentStyle={tooltipStyle}
                />
                <Bar dataKey="missing_pct" fill="var(--status-danger)" isAnimationActive={!reduced} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </m.section>
      </div>
    </div>
  );
}
