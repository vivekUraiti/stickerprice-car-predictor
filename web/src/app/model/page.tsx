"use client";

import { useEffect, useState } from "react";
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
import { formatNumber, formatUsd, formatUsdCompact, humanizeFeature } from "@/lib/format";
import type { InsightsData, MetricsData } from "@/lib/types";

export default function ModelPage() {
  const reduced = useReducedMotion();
  const [metrics, setMetrics] = useState<MetricsData | null>(null);
  const [insights, setInsights] = useState<InsightsData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([fetchMetrics(), fetchInsights()])
      .then(([mData, iData]) => {
        setMetrics(mData);
        setInsights(iData);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load model data."));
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

  if (!metrics || !insights) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-16 text-sm text-ink-muted">
        Loading model evaluation…
      </div>
    );
  }

  const maxSample = Math.max(
    ...insights.actual_vs_predicted_sample.map((p) => Math.max(p.actual, p.predicted)),
    100000
  );
  const topFeat = insights.permutation_importance[0];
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
          The model
        </h1>
        <p className="prose-measure mt-3 text-base leading-relaxed text-ink-muted">
          Evaluated once on{" "}
          <span className="font-mono-spec font-semibold text-ink">
            {formatNumber(metrics.split.test_rows)}
          </span>{" "}
          held-out cars using the exact 70/15/15 split (seed{" "}
          <span className="font-mono-spec text-ink">{metrics.split.seed}</span>).
          R² = {metrics.target_r2.toFixed(2)} is treated as a research target,
          not an assumed outcome.
        </p>
      </div>

      {/* Honest score ledger */}
      <dl className="mt-8 grid grid-cols-1 divide-y divide-hairline border-2 border-frame bg-surface sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
        <div className="p-5">
          <dt className="sticker-label">Final Test R²</dt>
          <dd className="font-mono-spec mt-2 text-3xl font-semibold text-ink">
            {metrics.test_scores.R2.toFixed(4)}
          </dd>
          <span
            className={`font-mono-spec mt-2 inline-block rounded-[2px] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.05em] ${
              metrics.target_reached
                ? "bg-accent text-accent-ink"
                : "bg-signal text-[#1C2126]"
            }`}
          >
            {metrics.target_reached
              ? `Target ${metrics.target_r2.toFixed(2)} reached`
              : `Below ${metrics.target_r2.toFixed(2)} target`}
          </span>
        </div>
        <div className="p-5">
          <dt className="sticker-label">Test MAE</dt>
          <dd className="font-mono-spec mt-2 text-3xl font-semibold text-ink">
            {formatUsd(metrics.test_scores.MAE)}
          </dd>
          <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
            Typical absolute gap between predicted and advertised price.
          </p>
        </div>
        <div className="p-5">
          <dt className="sticker-label">Test RMSE</dt>
          <dd className="font-mono-spec mt-2 text-3xl font-semibold text-ink">
            {formatUsd(metrics.test_scores.RMSE)}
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
            {(metrics.model_file_size_bytes / (1024 * 1024)).toFixed(2)} MiB compressed
          </p>
        </div>
      </dl>

      {/* Leaderboard */}
      {metrics.leaderboard.length > 0 && (
        <section className="mt-10">
          <h2 className="font-display text-2xl font-extrabold text-ink">
            Validation leaderboard ({metrics.leaderboard.length} models benchmarked)
          </h2>
          <p className="prose-measure mt-1.5 text-sm leading-relaxed text-ink-muted">
            Trained on the same{" "}
            <span className="font-mono-spec text-ink">
              {formatNumber(metrics.split.compare_train_rows)}
            </span>{" "}
            training sample and scored on{" "}
            <span className="font-mono-spec text-ink">
              {formatNumber(metrics.split.validation_rows)}
            </span>{" "}
            validation rows. Optional CatBoost is wired in{" "}
            <code className="font-mono-spec text-xs">ml/train.py</code> when installed.
          </p>
          <div className="table-scroll-fade mt-4 rounded-[2px] border border-frame bg-surface">
            <table className="w-full min-w-[600px] border-collapse text-left text-sm">
              <thead className="border-b border-frame bg-subtle font-mono-spec text-[11px] uppercase tracking-[0.06em] text-ink-muted">
                <tr>
                  <th className="px-4 py-3">Rank</th>
                  <th className="px-4 py-3">Model</th>
                  <th className="px-4 py-3 text-right">Val R²</th>
                  <th className="px-4 py-3 text-right">Val MAE</th>
                  <th className="px-4 py-3 text-right">Val RMSE</th>
                  <th className="px-4 py-3 text-right">Fit time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {metrics.leaderboard.map((row) => (
                  <tr key={row.model} className={row.is_winner ? "bg-accent/10" : ""}>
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
                      {row.R2.toFixed(4)}
                    </td>
                    <td className="font-mono-spec px-4 py-3 text-right">{formatUsd(row.MAE)}</td>
                    <td className="font-mono-spec px-4 py-3 text-right">{formatUsd(row.RMSE)}</td>
                    <td className="font-mono-spec px-4 py-3 text-right text-ink-muted">
                      {row.fit_seconds.toFixed(1)}s
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Tuning log */}
      {metrics.tuning_attempts.length > 0 && (
        <section className="mt-10">
          <h2 className="font-display text-2xl font-extrabold text-ink">
            Hyperparameter tuning attempts
          </h2>
          <p className="prose-measure mt-1.5 text-sm leading-relaxed text-ink-muted">
            Each setting is tested against the baseline {metrics.winner} run on
            the validation split and kept only when validation R² improves.
          </p>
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
                      {formatUsd(attempt.MAE)}
                    </td>
                    <td className="font-mono-spec px-4 py-3 text-xs font-semibold">
                      {attempt.selected ? "Selected" : "Rejected"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Scatter & Feature importance */}
      <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-2 lg:gap-8">
        <m.section
          initial={reduced ? false : { opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.15 }}
          transition={{ duration: 0.45 }}
          className="rounded-[2px] border border-frame bg-surface p-4 sm:p-6"
        >
          <h2 className="font-display text-xl font-extrabold text-ink">
            Actual vs. predicted (anonymous sample)
          </h2>
          <p className="prose-measure mt-1.5 text-sm leading-relaxed text-ink-muted">
            {formatNumber(insights.actual_vs_predicted_sample.length)} randomly
            sampled held-out test cars. Distance from the red dashed line shows
            where rare luxury listings create larger residuals.
          </p>
          <div className="mt-4 h-[290px] w-full sm:h-[340px]">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 12, right: 12, bottom: 12, left: 0 }}>
                <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="2 2" />
                <XAxis
                  type="number"
                  dataKey="actual"
                  name="Actual"
                  domain={[0, maxSample]}
                  tickFormatter={(v) => formatUsdCompact(Number(v))}
                  stroke="var(--ink-secondary)"
                  fontSize={10}
                  style={{ fontFamily: "var(--font-ibm-mono), monospace" }}
                />
                <YAxis
                  type="number"
                  dataKey="predicted"
                  name="Predicted"
                  domain={[0, maxSample]}
                  tickFormatter={(v) => formatUsdCompact(Number(v))}
                  stroke="var(--ink-secondary)"
                  fontSize={10}
                  width={52}
                  style={{ fontFamily: "var(--font-ibm-mono), monospace" }}
                />
                <Tooltip formatter={(v) => formatUsd(Number(v))} contentStyle={tooltipStyle} />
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
        </m.section>

        <m.section
          initial={reduced ? false : { opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.15 }}
          transition={{ duration: 0.45 }}
          className="rounded-[2px] border border-frame bg-surface p-4 sm:p-6"
        >
          <h2 className="font-display text-xl font-extrabold text-ink">
            Overall feature importance
          </h2>
          <p className="prose-measure mt-1.5 text-sm leading-relaxed text-ink-muted">
            Permutation importance measures test-set R² drop when each column is
            shuffled
            {topFeat
              ? ` (${humanizeFeature(topFeat.feature)} leads at ${topFeat.importance_mean.toFixed(4)})`
              : ""}
            . This shows <strong className="text-ink">overall model sensitivity—never the reason for one single car&apos;s price</strong>.
          </p>
          <div className="mt-4 h-[340px] w-full">
            <ResponsiveContainer width="100%" height="100%">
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
                  width={126}
                  style={{ fontFamily: "var(--font-ibm-mono), monospace" }}
                />
                <Tooltip
                  formatter={(v) => [Number(v).toFixed(4), "R² drop when shuffled"]}
                  contentStyle={tooltipStyle}
                />
                <Bar dataKey="importance_mean" fill="var(--accent-primary)" isAnimationActive={!reduced} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </m.section>
      </div>
    </div>
  );
}
