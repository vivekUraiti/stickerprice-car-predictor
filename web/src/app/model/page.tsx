"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { m, useReducedMotion } from "motion/react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { fetchInsights, fetchMetrics } from "@/lib/api";
import { useMarket } from "@/lib/MarketContext";
import {
  formatMoney,
  formatMoneyCompact,
  formatNumber,
  humanizeFeature,
} from "@/lib/format";
import type { InsightsData, MetricsData } from "@/lib/types";
import { TiltCard3D } from "@/components/three/TiltCard3D";
import {
  BlueprintRule,
  KineticHeadline,
  KineticSubheading,
  RevealUp,
} from "@/components/motion";

const ModelBenchmark3D = dynamic(
  () => import("@/components/three/ModelBenchmark3D").then((mod) => mod.ModelBenchmark3D),
  { ssr: false }
);

export default function ModelPage() {
  const { market, isRussia, switchMarket } = useMarket();
  const reduced = useReducedMotion();
  const [metrics, setMetrics] = useState<MetricsData | null>(null);
  const [insights, setInsights] = useState<InsightsData | null>(null);
  const [usSnapshot, setUsSnapshot] = useState<{
    metrics: MetricsData;
    cleanRows: number;
  } | null>(null);
  const [ruSnapshot, setRuSnapshot] = useState<{
    metrics: MetricsData;
    cleanRows: number;
  } | null>(null);
  const [importanceTab, setImportanceTab] = useState<"permutation" | "gain">(
    "permutation"
  );
  const [hoveredModel, setHoveredModel] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setMetrics(null);
    setInsights(null);
    setError(null);

    Promise.all([fetchMetrics(market), fetchInsights(market)])
      .then(([mData, iData]) => {
        if (!active) return;
        setMetrics(mData);
        setInsights(iData);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : "Failed to load model data.");
        }
      });

    // Load compact dual-market snapshot metadata (kept strictly side-by-side, never merged)
    Promise.all([fetchMetrics("us"), fetchInsights("us")])
      .then(([mUs, iUs]) => {
        if (active) {
          setUsSnapshot({
            metrics: mUs,
            cleanRows: iUs.data_quality.clean_rows,
          });
        }
      })
      .catch(() => {});

    Promise.all([fetchMetrics("ru"), fetchInsights("ru")])
      .then(([mRu, iRu]) => {
        if (active) {
          setRuSnapshot({
            metrics: mRu,
            cleanRows: iRu.data_quality.clean_rows,
          });
        }
      })
      .catch(() => {});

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
                ? "ПТС DOSSIER 06 · RUSSIA BENCHMARK & RESIDUALS"
                : "SPEC 06 · USA BENCHMARK & RESIDUALS"
            }
            lines={[
              isRussia ? "The Russia model (RUB)" : "The USA model (USD)",
            ]}
            waitForPreloader
            className="font-display text-3xl font-black tracking-[-0.035em] text-ink sm:text-5xl"
          />
          <KineticSubheading delay={0.16} waitForPreloader>
            <p className="prose-measure mt-3 text-base leading-relaxed text-ink-muted">
              Evaluated once on{" "}
              <span className="font-mono-spec font-semibold text-ink">
                {metrics ? formatNumber(metrics.split.test_rows) : "…"}
              </span>{" "}
              held-out {isRussia ? "Drom.ru" : "Cars.com"} vehicles using the exact
              70/15/15 split (seed{" "}
              <span className="font-mono-spec text-ink">
                {metrics ? metrics.split.seed : "42"}
              </span>
              ). R² = {metrics ? metrics.target_r2.toFixed(2) : "0.90"} is a
              research target, not an assumed outcome.
            </p>
          </KineticSubheading>
        </div>

        <span className="font-mono-spec inline-flex w-fit items-center rounded-[2px] border border-frame bg-surface px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.07em] text-ink">
          {isRussia ? "LGBM 2,000 TREES · RUB" : "LGBM 1,000 TREES · USD"}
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

  if (!metrics || !insights) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8 lg:py-14">
        {header}
        <p className="mt-8 text-sm text-ink-muted">Loading model evaluation…</p>
      </div>
    );
  }

  const maxSample = Math.max(
    ...insights.actual_vs_predicted_sample.map((p) => Math.max(p.actual, p.predicted)),
    isRussia ? 3_000_000 : 100_000
  );
  const topFeat = insights.permutation_importance[0];
  const hasGainImportance = Boolean(
    insights.gain_importance && insights.gain_importance.length > 0
  );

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

      {/* Honest score ledger */}
      <RevealUp mountImmediate delay={0.2}>
        <TiltCard3D maxTilt={2} className="mt-8">
          <dl className="grid grid-cols-1 divide-y divide-hairline border-2 border-frame bg-surface sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
            <div className="p-5">
              <dt className="sticker-label">Final Test R²</dt>
              <dd className="font-mono-spec mt-2 text-3xl font-semibold text-ink">
                {metrics.test_scores.R2.toFixed(4)}
              </dd>
              <span
                className={`font-mono-spec mt-2 inline-block rounded-[2px] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.05em] ${
                  metrics.target_reached
                    ? "bg-accent text-accent-ink"
                    : "bg-signal text-signal-ink"
                }`}
              >
                {metrics.target_reached
                  ? `Target ${metrics.target_r2.toFixed(2)} reached`
                  : `Below ${metrics.target_r2.toFixed(2)} target`}
              </span>
            </div>
            <div className="p-5">
              <dt className="sticker-label">
                Test MAE ({isRussia ? "RUB" : "USD"})
              </dt>
              <dd className="font-mono-spec mt-2 text-3xl font-semibold text-ink">
                {formatMoney(metrics.test_scores.MAE, market)}
              </dd>
              <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
                {metrics.test_scores.MdAPE !== undefined
                  ? `Typical absolute rouble error · Median APE ${metrics.test_scores.MdAPE.toFixed(2)}%.`
                  : "Typical absolute dollar gap between predicted and advertised price."}
              </p>
            </div>
            <div className="p-5">
              <dt className="sticker-label">
                Test RMSE ({isRussia ? "RUB" : "USD"})
              </dt>
              <dd className="font-mono-spec mt-2 text-3xl font-semibold text-ink">
                {formatMoney(metrics.test_scores.RMSE, market)}
              </dd>
              <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
                Weights large misses on luxury or rare vehicles more heavily.
              </p>
            </div>
            <div className="p-5">
              <dt className="sticker-label">Served Artifact</dt>
              <dd className="font-display mt-2 text-xl font-black text-ink">
                {metrics.final_model_class}
              </dd>
              <p className="font-mono-spec mt-1.5 text-xs text-ink-muted">
                {(metrics.model_file_size_bytes / (1024 * 1024)).toFixed(2)} MiB ·{" "}
                {metrics.features.length} features
              </p>
            </div>
          </dl>
        </TiltCard3D>
      </RevealUp>

      {/* Russia Newest-Year (2025) Out-of-Sample Slice Check */}
      {isRussia && metrics.newest_year_check?.held_out_test_scores && (
        <RevealUp
          as="section"
          className="mt-6 rounded-[2px] border border-frame bg-surface p-4 sm:p-5"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="sticker-label">
                Section 15 Temporal Check · {metrics.newest_year_check.newest_year} Adverts
              </div>
              <h2 className="font-display mt-0.5 text-lg font-extrabold text-ink">
                Held-out {metrics.newest_year_check.newest_year} test-slice accuracy
              </h2>
              <p className="prose-measure mt-1 text-xs leading-relaxed text-ink-muted">
                {metrics.newest_year_check.note} Scored across{" "}
                <strong className="font-mono-spec text-ink">
                  {formatNumber(metrics.newest_year_check.held_out_test_newest_year_rows)}
                </strong>{" "}
                untouched {metrics.newest_year_check.newest_year} listings.
              </p>
            </div>
            <div className="flex flex-wrap gap-4 font-mono-spec text-xs">
              <div>
                <div className="text-[10px] uppercase text-ink-muted">2025 R²</div>
                <div className="mt-0.5 text-lg font-bold text-accent-text">
                  {metrics.newest_year_check.held_out_test_scores.R2.toFixed(4)}
                </div>
              </div>
              <div>
                <div className="text-[10px] uppercase text-ink-muted">2025 MAE</div>
                <div className="mt-0.5 text-lg font-bold text-ink">
                  {formatMoney(metrics.newest_year_check.held_out_test_scores.MAE, "ru")}
                </div>
              </div>
              <div>
                <div className="text-[10px] uppercase text-ink-muted">2025 MdAPE</div>
                <div className="mt-0.5 text-lg font-bold text-ink">
                  {metrics.newest_year_check.held_out_test_scores.MdAPE.toFixed(2)}%
                </div>
              </div>
            </div>
          </div>
        </RevealUp>
      )}

      {/* Compact "USA vs. Russia Model Snapshot" Comparison Card */}
      {(usSnapshot || ruSnapshot) && (
        <RevealUp
          as="section"
          className="mt-8 rounded-[2px] border-2 border-frame bg-surface p-4 sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
            <div>
              <div className="sticker-label">
                Dual-Pipeline Architecture · Strict Isolation
              </div>
              <h2 className="font-display mt-0.5 text-xl font-extrabold text-ink">
                USA vs. Russia model snapshot
              </h2>
            </div>
            <span className="font-mono-spec rounded-[2px] border border-hairline bg-subtle px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.06em] text-ink-muted">
              Separate Datasets · Separate Currencies · Never Merged
            </span>
          </div>
          <p className="prose-measure text-xs leading-relaxed text-ink-muted">
            Dollar (USD) and Rouble (RUB) MAE/RMSE cannot be compared directly because
            each model operates on a different country&apos;s marketplace, currency,
            time horizon, and vehicle fleet structure.
          </p>

          <div className="table-scroll-fade mt-4 border border-hairline">
            <table className="w-full min-w-[620px] border-collapse text-left text-xs">
              <thead className="border-b border-frame bg-subtle font-mono-spec text-[10px] uppercase tracking-[0.06em] text-ink-muted">
                <tr>
                  <th className="px-3.5 py-2.5">Pipeline</th>
                  <th className="px-3.5 py-2.5">Dataset &amp; License</th>
                  <th className="px-3.5 py-2.5 text-right">Clean Cars</th>
                  <th className="px-3.5 py-2.5 text-right">Features</th>
                  <th className="px-3.5 py-2.5 text-right">Test R²</th>
                  <th className="px-3.5 py-2.5 text-right">Test MAE (Native)</th>
                  <th className="px-3.5 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline font-mono-spec">
                <tr className={!isRussia ? "bg-accent/10" : ""}>
                  <td className="px-3.5 py-3 font-bold text-ink">
                    USA · USD · mi
                  </td>
                  <td className="px-3.5 py-3 text-ink-muted">
                    Cars.com (2026) · CC BY 4.0
                  </td>
                  <td className="px-3.5 py-3 text-right">
                    {usSnapshot ? formatNumber(usSnapshot.cleanRows) : "…"}
                  </td>
                  <td className="px-3.5 py-3 text-right">
                    {usSnapshot ? usSnapshot.metrics.features.length : 17}
                  </td>
                  <td className="px-3.5 py-3 text-right font-bold text-ink">
                    {usSnapshot ? usSnapshot.metrics.test_scores.R2.toFixed(4) : "…"}
                  </td>
                  <td className="px-3.5 py-3 text-right">
                    {usSnapshot
                      ? formatMoney(usSnapshot.metrics.test_scores.MAE, "us")
                      : "…"}
                  </td>
                  <td className="px-3.5 py-3 text-right">
                    {!isRussia ? (
                      <span className="rounded-[2px] bg-accent px-2 py-0.5 text-[10px] font-bold uppercase text-accent-ink">
                        Active
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => switchMarket("us")}
                        className="underline underline-offset-2 hover:text-accent-text"
                      >
                        Inspect USA
                      </button>
                    )}
                  </td>
                </tr>
                <tr className={isRussia ? "bg-accent/10" : ""}>
                  <td className="px-3.5 py-3 font-bold text-ink">
                    Russia · RUB · km
                  </td>
                  <td className="px-3.5 py-3 text-ink-muted">
                    Drom.ru (2007–2025) · LGPL-3.0
                  </td>
                  <td className="px-3.5 py-3 text-right">
                    {ruSnapshot ? formatNumber(ruSnapshot.cleanRows) : "…"}
                  </td>
                  <td className="px-3.5 py-3 text-right">
                    {ruSnapshot ? ruSnapshot.metrics.features.length : 23}
                  </td>
                  <td className="px-3.5 py-3 text-right font-bold text-ink">
                    {ruSnapshot ? ruSnapshot.metrics.test_scores.R2.toFixed(4) : "…"}
                  </td>
                  <td className="px-3.5 py-3 text-right">
                    {ruSnapshot
                      ? formatMoney(ruSnapshot.metrics.test_scores.MAE, "ru")
                      : "…"}
                  </td>
                  <td className="px-3.5 py-3 text-right">
                    {isRussia ? (
                      <span className="rounded-[2px] bg-accent px-2 py-0.5 text-[10px] font-bold uppercase text-accent-ink">
                        Active
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => switchMarket("ru")}
                        className="underline underline-offset-2 hover:text-accent-text"
                      >
                        Inspect Russia
                      </button>
                    )}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </RevealUp>
      )}

      <ModelBenchmark3D
        metrics={metrics}
        insights={insights}
        activeModel={hoveredModel}
        onHoverModel={setHoveredModel}
      />

      {/* Leaderboard */}
      {metrics.leaderboard.length > 0 && (
        <RevealUp as="section" className="mt-10">
          <BlueprintRule className="mb-6" />
          <h2 className="font-display text-2xl font-extrabold text-ink">
            Model comparison ({metrics.leaderboard.length} candidate architectures)
          </h2>
          <p className="prose-measure mt-1.5 text-sm leading-relaxed text-ink-muted">
            {metrics.leaderboard_note ??
              `Trained on the same ${formatNumber(
                metrics.split.compare_train_rows
              )} training sample and scored on ${formatNumber(
                metrics.split.validation_rows
              )} validation rows.`}
          </p>
          <div className="table-scroll-fade mt-4 rounded-[2px] border border-frame bg-surface">
            <table className="w-full min-w-[600px] border-collapse text-left text-sm">
              <thead className="border-b border-frame bg-subtle font-mono-spec text-[11px] uppercase tracking-[0.06em] text-ink-muted">
                <tr>
                  <th className="px-4 py-3">Rank</th>
                  <th className="px-4 py-3">Model</th>
                  <th className="px-4 py-3 text-right">R²</th>
                  <th className="px-4 py-3 text-right">MAE</th>
                  <th className="px-4 py-3 text-right">RMSE</th>
                  <th className="px-4 py-3 text-right">
                    {isRussia ? "Evaluation Status" : "Fit time"}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {metrics.leaderboard.map((row) => (
                  <tr
                    key={row.model}
                    onMouseEnter={() => setHoveredModel(row.model)}
                    onMouseLeave={() => setHoveredModel(null)}
                    className={`transition-colors ${
                      hoveredModel === row.model
                        ? "bg-signal/15"
                        : row.is_winner
                          ? "bg-accent/10"
                          : "hover:bg-subtle/60"
                    }`}
                  >
                    <td className="font-mono-spec px-4 py-3 font-semibold">{row.rank}</td>
                    <td className="px-4 py-3 font-bold text-ink">
                      {row.model}
                      {row.is_winner && (
                        <span className="font-mono-spec ml-2 rounded-[2px] bg-accent px-1.5 py-0.5 text-[10px] font-semibold uppercase text-accent-ink">
                          Winner
                        </span>
                      )}
                    </td>
                    <td className="font-mono-spec px-4 py-3 text-right font-semibold">
                      {typeof row.R2 === "number" ? row.R2.toFixed(4) : "—"}
                    </td>
                    <td className="font-mono-spec px-4 py-3 text-right">
                      {typeof row.MAE === "number"
                        ? formatMoney(row.MAE, market)
                        : "—"}
                    </td>
                    <td className="font-mono-spec px-4 py-3 text-right">
                      {typeof row.RMSE === "number"
                        ? formatMoney(row.RMSE, market)
                        : "—"}
                    </td>
                    <td className="font-mono-spec px-4 py-3 text-right text-xs text-ink-muted">
                      {typeof row.fit_seconds === "number"
                        ? `${row.fit_seconds.toFixed(1)}s`
                        : row.evaluation_basis ?? "Colab run"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </RevealUp>
      )}

      {/* Tuning log (USA persisted tuning attempts) */}
      {metrics.tuning_attempts && metrics.tuning_attempts.length > 0 && (
        <RevealUp as="section" className="mt-10">
          <BlueprintRule className="mb-6" />
          <h2 className="font-display text-2xl font-extrabold text-ink">
            Hyperparameter tuning attempts
          </h2>
          <div className="table-scroll-fade mt-4 rounded-[2px] border border-frame bg-surface">
            <table className="w-full min-w-[540px] border-collapse text-left text-sm">
              <thead className="border-b border-frame bg-subtle font-mono-spec text-[11px] uppercase tracking-[0.06em] text-ink-muted">
                <tr>
                  <th className="px-4 py-3">Parameters tried</th>
                  <th className="px-4 py-3 text-right">Val R²</th>
                  <th className="px-4 py-3 text-right">Delta R²</th>
                  <th className="px-4 py-3 text-right">Val MAE</th>
                  <th className="px-4 py-3">Decision</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {metrics.tuning_attempts.map((attempt, i) => (
                  <tr key={i}>
                    <td className="font-mono-spec px-4 py-3 text-xs text-ink">
                      {JSON.stringify(attempt.params)}
                    </td>
                    <td className="font-mono-spec px-4 py-3 text-right font-semibold">
                      {attempt.R2.toFixed(4)}
                    </td>
                    <td
                      className={`font-mono-spec px-4 py-3 text-right font-medium ${
                        attempt.delta_r2 >= 0 ? "text-accent-text" : "text-danger"
                      }`}
                    >
                      {attempt.delta_r2 >= 0 ? "+" : ""}
                      {attempt.delta_r2.toFixed(5)}
                    </td>
                    <td className="font-mono-spec px-4 py-3 text-right">
                      {formatMoney(attempt.MAE, market)}
                    </td>
                    <td className="font-mono-spec px-4 py-3 text-xs font-semibold">
                      {attempt.selected ? "Selected" : "Rejected"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </RevealUp>
      )}

      {/* Scatter & Feature importance */}
      <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-2 lg:gap-8">
        <RevealUp
          as="section"
          index={0}
          className="rounded-[2px] border border-frame bg-surface p-4 sm:p-6"
        >
          <h2 className="font-display text-xl font-extrabold text-ink">
            Actual vs. predicted ({isRussia ? "RUB" : "USD"} sample)
          </h2>
          <p className="prose-measure mt-1.5 text-sm leading-relaxed text-ink-muted">
            {formatNumber(insights.actual_vs_predicted_sample.length)} randomly
            sampled held-out test cars (zero PII, zero advert URLs).
          </p>
          <div className="mt-4 h-[290px] w-full sm:h-[340px]">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 12, right: 12, bottom: 12, left: 4 }}>
                <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="2 2" />
                <XAxis
                  type="number"
                  dataKey="actual"
                  name="Actual"
                  domain={[0, maxSample]}
                  tickFormatter={(v) => formatMoneyCompact(Number(v), market)}
                  stroke="var(--ink-secondary)"
                  fontSize={10}
                  style={{ fontFamily: "var(--font-ibm-mono), monospace" }}
                />
                <YAxis
                  type="number"
                  dataKey="predicted"
                  name="Predicted"
                  domain={[0, maxSample]}
                  tickFormatter={(v) => formatMoneyCompact(Number(v), market)}
                  stroke="var(--ink-secondary)"
                  fontSize={10}
                  width={64}
                  style={{ fontFamily: "var(--font-ibm-mono), monospace" }}
                />
                <Tooltip
                  formatter={(v) => formatMoney(Number(v), market)}
                  contentStyle={tooltipStyle}
                />
                <ReferenceLine
                  segment={[
                    { x: 0, y: 0 },
                    { x: maxSample, y: maxSample },
                  ]}
                  stroke="var(--status-danger)"
                  strokeDasharray="5 3"
                />
                <Scatter
                  data={insights.actual_vs_predicted_sample}
                  fill="var(--accent-primary)"
                  fillOpacity={0.35}
                  isAnimationActive={!reduced}
                />
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        </RevealUp>

        <RevealUp
          as="section"
          index={1}
          className="rounded-[2px] border border-frame bg-surface p-4 sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-xl font-extrabold text-ink">
              Feature importance
            </h2>
            {hasGainImportance && (
              <div className="inline-flex rounded-[2px] border border-hairline bg-subtle p-0.5 text-xs">
                {(
                  [
                    { id: "permutation", label: "Permutation (Test)" },
                    { id: "gain", label: "Split Gain (%)" },
                  ] as const
                ).map((tab) => {
                  const active = importanceTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setImportanceTab(tab.id)}
                      className={`relative min-h-8 rounded-[2px] px-2.5 font-mono-spec text-[11px] font-semibold transition-colors ${
                        active ? "text-canvas" : "text-ink-muted hover:text-ink"
                      }`}
                    >
                      {active && (
                        <m.span
                          layoutId="feat-imp-tab"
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
            )}
          </div>

          <p className="prose-measure mt-1.5 text-sm leading-relaxed text-ink-muted">
            {importanceTab === "gain" && hasGainImportance ? (
              <>
                LightGBM split-gain share inside the 2,000 fitted trees (
                <code className="font-mono-spec">name_year</code> accounts for{" "}
                <strong className="text-ink">88.3%</strong> of total tree split gain,
                followed by <code className="font-mono-spec">main_trim</code> and{" "}
                <code className="font-mono-spec">listing_time</code>).
              </>
            ) : (
              <>
                Permutation importance measures held-out test R² drop when each
                column is shuffled
                {topFeat
                  ? ` (${humanizeFeature(topFeat.feature)} leads at ${topFeat.importance_mean.toFixed(4)})`
                  : ""}
                .
              </>
            )}
          </p>

          <div className="mt-4 h-[340px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              {importanceTab === "gain" && hasGainImportance ? (
                <BarChart
                  data={(insights.gain_importance ?? []).slice(0, 12).map((f) => ({
                    ...f,
                    label: humanizeFeature(f.feature),
                  }))}
                  layout="vertical"
                  margin={{ left: 6, right: 12 }}
                >
                  <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="2 2" horizontal={false} />
                  <XAxis
                    type="number"
                    stroke="var(--ink-secondary)"
                    fontSize={10}
                    tickFormatter={(v) => `${v}%`}
                    style={{ fontFamily: "var(--font-ibm-mono), monospace" }}
                  />
                  <YAxis
                    type="category"
                    dataKey="label"
                    stroke="var(--ink-secondary)"
                    fontSize={10}
                    width={140}
                    style={{ fontFamily: "var(--font-ibm-mono), monospace" }}
                  />
                  <Tooltip
                    formatter={(v) => [`${Number(v).toFixed(3)}%`, "Tree split gain share"]}
                    contentStyle={tooltipStyle}
                  />
                  <Bar dataKey="gain_share_pct" fill="var(--accent-primary)" isAnimationActive={!reduced} />
                </BarChart>
              ) : (
                <BarChart
                  data={insights.permutation_importance.slice(0, 12).map((f) => ({
                    ...f,
                    label: humanizeFeature(f.feature),
                  }))}
                  layout="vertical"
                  margin={{ left: 6, right: 12 }}
                >
                  <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="2 2" horizontal={false} />
                  <XAxis
                    type="number"
                    stroke="var(--ink-secondary)"
                    fontSize={10}
                    style={{ fontFamily: "var(--font-ibm-mono), monospace" }}
                  />
                  <YAxis
                    type="category"
                    dataKey="label"
                    stroke="var(--ink-secondary)"
                    fontSize={10}
                    width={140}
                    style={{ fontFamily: "var(--font-ibm-mono), monospace" }}
                  />
                  <Tooltip
                    formatter={(v) => [Number(v).toFixed(4), "R² drop when shuffled"]}
                    contentStyle={tooltipStyle}
                  />
                  <Bar dataKey="importance_mean" fill="var(--accent-primary)" isAnimationActive={!reduced} />
                </BarChart>
              )}
            </ResponsiveContainer>
          </div>
        </RevealUp>
      </div>
    </div>
  );
}
