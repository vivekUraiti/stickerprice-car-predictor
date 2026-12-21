"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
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
import { useMarket } from "@/lib/MarketContext";
import {
  formatMoney,
  formatMoneyCompact,
  formatNumber,
} from "@/lib/format";
import type { InsightsData } from "@/lib/types";
import {
  BlueprintRule,
  KineticHeadline,
  KineticSubheading,
  ParallaxTick,
  RevealUp,
  StickyStackCard,
} from "@/components/motion";

const MarketLandscape3D = dynamic(
  () => import("@/components/three/MarketLandscape3D").then((mod) => mod.MarketLandscape3D),
  { ssr: false }
);

export default function InsightsPage() {
  const { market, isRussia } = useMarket();
  const reduced = useReducedMotion();
  const [data, setData] = useState<InsightsData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [makeMode, setMakeMode] = useState<"min_500_listings" | "all" | "most_common">(
    "min_500_listings"
  );

  useEffect(() => {
    let active = true;
    setData(null);
    setError(null);
    fetchInsights(market)
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : "Failed to load insights.");
        }
      });
    return () => {
      active = false;
    };
  }, [market]);

  const header = (
    <>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl">
          <KineticHeadline
            registrationTag={
              isRussia
                ? "ПТС DOSSIER 05 · DROM.RU TELEMETRY (RUB)"
                : "SPEC 05 · CARS.COM MARKET TELEMETRY (USD)"
            }
            lines={[
              isRussia ? "Russia market insights" : "USA market insights",
            ]}
            waitForPreloader
            className="font-display text-3xl font-black tracking-[-0.035em] text-ink sm:text-5xl"
          />
          <KineticSubheading delay={0.16} waitForPreloader>
            <p className="prose-measure mt-3 text-base leading-relaxed text-ink-muted">
              Aggregate statistics computed strictly from the cleaned{" "}
              {isRussia ? "Drom.ru (2007–2025)" : "Cars.com"} training split ({" "}
              <span className="font-mono-spec font-semibold text-ink">
                {data ? formatNumber(data.price_summary.count) : "…"}
              </span>{" "}
              vehicles in <strong className="text-ink">{isRussia ? "RUB (₽)" : "USD ($)"}</strong>
              ). Zero cross-country distributions or currencies are mixed.
            </p>
          </KineticSubheading>
        </div>

        <span className="font-mono-spec inline-flex w-fit items-center rounded-[2px] border border-frame bg-surface px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.07em] text-ink">
          {isRussia ? "RUSSIA · DROM.RU · RUB" : "USA · CARS.COM · USD"}
        </span>
      </div>
      <BlueprintRule thickness="strong" mountImmediate className="mt-5" />
    </>
  );

  if (error) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8 lg:py-14">
        {header}
        <p role="alert" className="mt-8 rounded-[2px] border border-danger p-4 text-sm text-danger">
          {error}
        </p>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8 lg:py-14">
        {header}
        <p className="mt-8 text-sm text-ink-muted">
          Loading {isRussia ? "Russia Drom.ru" : "USA Cars.com"} market insights…
        </p>
      </div>
    );
  }

  const summary = data.price_summary;
  const skew = summary.mean - summary.median;
  const histCap = isRussia
    ? (data.price_histogram.cap_rub ?? 5_000_000)
    : (data.price_histogram.cap_usd ?? 100_000);

  const age0 = data.price_by_age.find((a) => a.age === 0) ?? data.price_by_age[0];
  const age5 = data.price_by_age.find((a) => a.age === 5);
  const age10 = data.price_by_age.find((a) => a.age === 10);
  const drop5Pct =
    age0 && age5 && age0.median_price > 0
      ? Math.round(((age0.median_price - age5.median_price) / age0.median_price) * 100)
      : null;

  const activeMakes = data.top_makes[makeMode];
  const topMake = activeMakes[0];
  const topMissing = data.missing_values[0];
  const secondMissing = data.missing_values[1];

  const tooltipStyle = {
    backgroundColor: "var(--bg-surface)",
    borderColor: "var(--border-strong)",
    borderRadius: "2px",
    fontSize: "12px",
    fontFamily: "var(--font-ibm-mono), monospace",
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8 lg:py-14">
      {header}

      <MarketLandscape3D
        data={data}
        makeMode={makeMode}
        onMakeModeChange={setMakeMode}
      />

      {/* Russia-exclusive: 2007–2025 Advert Year Trajectory (c031) */}
      {isRussia && data.price_by_listing_year && data.price_by_listing_year.length > 0 && (
        <StickyStackCard index={0} total={5} className="mt-8">
          <RevealUp
            as="section"
            className="rounded-[2px] border border-frame bg-surface p-4 sm:p-6"
          >
            <ParallaxTick range={4} className="mb-1">
              <div className="font-mono-spec text-[10px] font-medium uppercase tracking-[0.12em] text-accent-text">
                Temporal trajectory · 2007–2025 Drom.ru archive
              </div>
            </ParallaxTick>
            <h2 className="font-display text-xl font-extrabold text-ink">
              Median advertised price by year of advert (RUB)
            </h2>
            <p className="prose-measure mt-1.5 text-sm leading-relaxed text-ink-muted">
              Used-car asking prices in Russia rose steeply across 2007–2025—from{" "}
              <strong className="font-mono-spec text-ink">
                {formatMoney(data.price_by_listing_year[0].median_price, "ru")}
              </strong>{" "}
              in {data.price_by_listing_year[0].listing_year} to{" "}
              <strong className="font-mono-spec text-ink">
                {formatMoney(
                  data.price_by_listing_year[data.price_by_listing_year.length - 1]
                    .median_price,
                  "ru"
                )}
              </strong>{" "}
              in{" "}
              {
                data.price_by_listing_year[data.price_by_listing_year.length - 1]
                  .listing_year
              }
              . That is why <code className="font-mono-spec">listing_time</code> is a top-3
              feature and live estimates lock to <code className="font-mono-spec">2025-06-01</code>.
            </p>
            <div className="mt-5 h-[260px] w-full sm:h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={data.price_by_listing_year}
                  margin={{ left: 4, right: 12 }}
                >
                  <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="2 2" />
                  <XAxis
                    dataKey="listing_year"
                    stroke="var(--ink-secondary)"
                    fontSize={10}
                    style={{ fontFamily: "var(--font-ibm-mono), monospace" }}
                  />
                  <YAxis
                    stroke="var(--ink-secondary)"
                    fontSize={10}
                    tickFormatter={(v) => formatMoneyCompact(Number(v), "ru")}
                    width={66}
                    style={{ fontFamily: "var(--font-ibm-mono), monospace" }}
                  />
                  <Tooltip
                    formatter={(v) => [formatMoney(Number(v), "ru"), "Median RUB"]}
                    labelFormatter={(yr) => `Advert year ${yr}`}
                    contentStyle={tooltipStyle}
                  />
                  <Line
                    type="monotone"
                    dataKey="median_price"
                    stroke="var(--accent-primary)"
                    strokeWidth={2.6}
                    dot={{ r: 3, fill: "var(--accent-primary)" }}
                    isAnimationActive={!reduced}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </RevealUp>
        </StickyStackCard>
      )}

      {/* Price distribution */}
      <StickyStackCard index={1} total={5} className="mt-8">
        <RevealUp
          as="section"
          className="rounded-[2px] border border-frame bg-surface p-4 sm:p-6"
        >
          <ParallaxTick range={4} className="mb-1">
            <div className="font-mono-spec text-[10px] font-medium uppercase tracking-[0.12em] text-ink-muted">
              Distribution · log1p({isRussia ? "price_rub" : "price_usd"}) target space
            </div>
          </ParallaxTick>
          <h2 className="font-display text-xl font-extrabold text-ink">
            Advertised price distribution ({isRussia ? "RUB" : "USD"})
          </h2>
          <p className="prose-measure mt-1.5 text-sm leading-relaxed text-ink-muted">
            The median training listing asks{" "}
            <strong className="font-mono-spec text-ink">
              {formatMoney(summary.median, market)}
            </strong>{" "}
            (middle half: {formatMoney(summary.p25, market)}–
            {formatMoney(summary.p75, market)}). Higher-priced vehicles pull the mean{" "}
            <span className="font-mono-spec text-ink">
              {formatMoney(Math.abs(skew), market)}
            </span>{" "}
            above the median to {formatMoney(summary.mean, market)}, with{" "}
            <span className="font-mono-spec text-ink">
              {formatNumber(data.price_histogram.overflow_count)}
            </span>{" "}
            listings above {formatMoneyCompact(histCap, market)}.
          </p>
          <div className="mt-5 h-[260px] w-full sm:h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.price_histogram.bins} margin={{ left: 0, right: 8 }}>
                <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="2 2" vertical={false} />
                <XAxis
                  dataKey="label"
                  stroke="var(--ink-secondary)"
                  fontSize={10}
                  minTickGap={28}
                  style={{ fontFamily: "var(--font-ibm-mono), monospace" }}
                />
                <YAxis
                  stroke="var(--ink-secondary)"
                  fontSize={10}
                  tickFormatter={(v) => formatNumber(Number(v))}
                  width={58}
                  style={{ fontFamily: "var(--font-ibm-mono), monospace" }}
                />
                <Tooltip
                  formatter={(v) => [formatNumber(Number(v)), "Listings"]}
                  labelFormatter={(_, payload) => {
                    const row = payload?.[0]?.payload;
                    return row
                      ? `${formatMoney(row.bin_start, market)} – ${formatMoney(
                          row.bin_end,
                          market
                        )}`
                      : "";
                  }}
                  contentStyle={tooltipStyle}
                />
                <Bar dataKey="count" fill="var(--accent-primary)" isAnimationActive={!reduced} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </RevealUp>
      </StickyStackCard>

      {/* Age and Distance Bands */}
      <div className="mt-6 grid grid-cols-1 gap-6 sm:mt-8 lg:grid-cols-2 lg:gap-8">
        <StickyStackCard index={2} total={5}>
          <RevealUp
            as="section"
            index={0}
            className="h-full rounded-[2px] border border-frame bg-surface p-4 sm:p-6"
          >
            <h2 className="font-display text-xl font-extrabold text-ink">
              Median price by vehicle age
            </h2>
            <p className="prose-measure mt-1.5 text-sm leading-relaxed text-ink-muted">
              {age0 && age5
                ? `At age ${age0.age} yrs the median advertised price is ${formatMoney(
                    age0.median_price,
                    market
                  )}. By age 5 it moves to ${formatMoney(age5.median_price, market)}${
                    drop5Pct !== null ? ` (−${drop5Pct}%)` : ""
                  }${
                    age10
                      ? `, and by age 10 to ${formatMoney(age10.median_price, market)}`
                      : ""
                  }.`
                : "Median advertised price across vehicle ages."}
            </p>
            <div className="mt-5 h-[250px] w-full sm:h-[280px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data.price_by_age} margin={{ left: 2, right: 10 }}>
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
                    tickFormatter={(v) => formatMoneyCompact(Number(v), market)}
                    width={62}
                    style={{ fontFamily: "var(--font-ibm-mono), monospace" }}
                  />
                  <Tooltip
                    formatter={(v) => [formatMoney(Number(v), market), "Median price"]}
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
          </RevealUp>
        </StickyStackCard>

        <StickyStackCard index={3} total={5}>
          <RevealUp
            as="section"
            index={1}
            className="h-full rounded-[2px] border border-frame bg-surface p-4 sm:p-6"
          >
            <h2 className="font-display text-xl font-extrabold text-ink">
              Median price by {isRussia ? "kilometer band (km)" : "mileage band (mi)"}
            </h2>
            <p className="prose-measure mt-1.5 text-sm leading-relaxed text-ink-muted">
              {isRussia
                ? "Median advertised rouble prices grouped across Drom.ru odometer bands in kilometers (100–1,000,000 km)."
                : "Median advertised dollar prices grouped across Cars.com odometer bands in miles (1–400,000 mi)."}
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
                    tickFormatter={(v) => formatMoneyCompact(Number(v), market)}
                    style={{ fontFamily: "var(--font-ibm-mono), monospace" }}
                  />
                  <YAxis
                    type="category"
                    dataKey="label"
                    stroke="var(--ink-secondary)"
                    fontSize={10}
                    width={84}
                    style={{ fontFamily: "var(--font-ibm-mono), monospace" }}
                  />
                  <Tooltip
                    formatter={(v) => [formatMoney(Number(v), market), "Median price"]}
                    contentStyle={tooltipStyle}
                  />
                  <Bar dataKey="median_price" fill="var(--ink-primary)" isAnimationActive={!reduced} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </RevealUp>
        </StickyStackCard>
      </div>

      {/* Russia Regional & Steering Breakdown */}
      {isRussia && data.top_regions && (
        <div className="mt-6 grid grid-cols-1 gap-6 sm:mt-8 lg:grid-cols-12 lg:gap-8">
          <RevealUp
            as="section"
            className="rounded-[2px] border border-frame bg-surface p-4 sm:p-6 lg:col-span-7"
          >
            <h2 className="font-display text-xl font-extrabold text-ink">
              Top Drom.ru regions by listing volume (RUB median)
            </h2>
            <p className="prose-measure mt-1.5 text-sm leading-relaxed text-ink-muted">
              Siberian, Far Eastern, and metropolitan regions carry distinct fleet ages and
              import mixes across the 110 regions known to the TargetEncoder.
            </p>
            <div className="mt-4 h-[320px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={data.top_regions.most_common.slice(0, 12)}
                  layout="vertical"
                  margin={{ left: 8, right: 12 }}
                >
                  <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="2 2" horizontal={false} />
                  <XAxis
                    type="number"
                    stroke="var(--ink-secondary)"
                    fontSize={10}
                    tickFormatter={(v) => formatMoneyCompact(Number(v), "ru")}
                    style={{ fontFamily: "var(--font-ibm-mono), monospace" }}
                  />
                  <YAxis
                    type="category"
                    dataKey="region"
                    stroke="var(--ink-secondary)"
                    fontSize={10}
                    width={142}
                    style={{ fontFamily: "var(--font-ibm-mono), monospace" }}
                  />
                  <Tooltip
                    formatter={(v, _n, item) => [
                      `${formatMoney(Number(v), "ru")} (${formatNumber(
                        item?.payload?.count ?? 0
                      )} adverts)`,
                      "Median price",
                    ]}
                    contentStyle={tooltipStyle}
                  />
                  <Bar dataKey="median_price" fill="var(--accent-primary)" isAnimationActive={!reduced} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </RevealUp>

          <RevealUp
            as="section"
            className="rounded-[2px] border border-frame bg-surface p-4 sm:p-6 lg:col-span-5"
          >
            <h2 className="font-display text-xl font-extrabold text-ink">
              Steering wheel side (LHD vs. RHD)
            </h2>
            <p className="prose-measure mt-1.5 text-sm leading-relaxed text-ink-muted">
              Right-hand-drive (<code className="font-mono-spec">правый</code>) Japanese
              imports form a major pillar of Far Eastern &amp; Siberian Drom.ru supply.
            </p>
            <dl className="mt-5 divide-y divide-hairline border border-hairline font-mono-spec text-xs">
              {(data.steering_breakdown ?? []).map((row) => (
                <div key={row.steering} className="flex items-center justify-between p-3.5">
                  <div>
                    <dt className="font-bold text-ink">{row.label}</dt>
                    <dd className="mt-0.5 text-[11px] text-ink-muted">
                      {formatNumber(row.count)} training adverts
                    </dd>
                  </div>
                  <div className="text-right">
                    <span className="text-sm font-bold text-accent-text">
                      {formatMoney(row.median_price, "ru")}
                    </span>
                    <div className="text-[10px] text-ink-muted">median</div>
                  </div>
                </div>
              ))}
            </dl>
          </RevealUp>
        </div>
      )}

      {/* Top makes & Missing data */}
      <div className="mt-6 grid grid-cols-1 gap-6 sm:mt-8 lg:grid-cols-2 lg:gap-8">
        <RevealUp
          as="section"
          index={0}
          className="rounded-[2px] border border-frame bg-surface p-4 sm:p-6"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="font-display text-xl font-extrabold text-ink">
              Top {isRussia ? "brands" : "makes"} by median price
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
              ? `${topMake.make} leads this view at a median advertised price of ${formatMoney(
                  topMake.median_price,
                  market
                )} across ${formatNumber(topMake.count)} training listings.`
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
                  tickFormatter={(v) => formatMoneyCompact(Number(v), market)}
                  style={{ fontFamily: "var(--font-ibm-mono), monospace" }}
                />
                <YAxis
                  type="category"
                  dataKey="make"
                  stroke="var(--ink-secondary)"
                  fontSize={10}
                  width={102}
                  style={{ fontFamily: "var(--font-ibm-mono), monospace" }}
                />
                <Tooltip
                  formatter={(v) => [formatMoney(Number(v), market), "Median price"]}
                  contentStyle={tooltipStyle}
                />
                <Bar dataKey="median_price" fill="var(--accent-primary)" isAnimationActive={!reduced} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </RevealUp>

        <RevealUp
          as="section"
          index={1}
          className="rounded-[2px] border border-frame bg-surface p-4 sm:p-6"
        >
          <h2 className="font-display text-xl font-extrabold text-ink">
            Missing data in raw listings (%)
          </h2>
          <p className="prose-measure mt-2 text-sm leading-relaxed text-ink-muted">
            {topMissing && secondMissing
              ? `${topMissing.column} (${topMissing.missing_pct.toFixed(1)}%) and ${secondMissing.column} (${secondMissing.missing_pct.toFixed(1)}%) carry the highest raw missingness—handled cleanly via SimpleImputer medians and TargetEncoder 'Unknown' buckets.`
              : "Missing percentage across raw columns before cleaning."}
          </p>
          <div className="mt-4 h-[340px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data.missing_values.slice(0, 16)}
                layout="vertical"
                margin={{ left: 6, right: 12 }}
              >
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
                  width={106}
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
        </RevealUp>
      </div>
    </div>
  );
}
