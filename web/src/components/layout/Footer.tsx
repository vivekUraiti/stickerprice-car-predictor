"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { m, useReducedMotion } from "motion/react";
import { ArrowRight, ShieldCheck } from "lucide-react";
import {
  fetchHealth,
  fetchInsights,
  fetchMetrics,
  subscribeColdStart,
} from "@/lib/api";
import { formatNumber, formatUsd } from "@/lib/format";
import type { HealthResponse, InsightsData, MetricsData } from "@/lib/types";

const EXPLORE_LINKS = [
  { href: "/", label: "Home" },
  { href: "/estimate", label: "Estimate" },
  { href: "/what-if", label: "What If curves" },
  { href: "/compare", label: "Compare cars" },
  { href: "/insights", label: "Market insights" },
  { href: "/model", label: "The model" },
  { href: "/method", label: "Method & limits" },
];

export function Footer() {
  const reduced = useReducedMotion();
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [metrics, setMetrics] = useState<MetricsData | null>(null);
  const [insights, setInsights] = useState<InsightsData | null>(null);
  const [waking, setWaking] = useState(false);

  useEffect(() => {
    const unsub = subscribeColdStart(setWaking);
    let active = true;

    fetchHealth()
      .then((h) => {
        if (active) setHealth(h);
      })
      .catch(() => {
        if (active) setHealth(null);
      });
    fetchMetrics()
      .then((res) => {
        if (active) setMetrics(res);
      })
      .catch(() => {});
    fetchInsights()
      .then((res) => {
        if (active) setInsights(res);
      })
      .catch(() => {});

    return () => {
      active = false;
      unsub();
    };
  }, []);

  const isOnline = Boolean(health?.model_loaded);
  const statusLabel = waking
    ? "Waking model…"
    : isOnline
      ? `API online · ${health?.model_class ?? "Ready"}`
      : "API standby";

  return (
    <m.footer
      initial={reduced ? false : { opacity: 0, y: 12 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.1 }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      className="mt-16 border-t-2 border-frame bg-[#181D22] text-[#FAFBFC] sm:mt-24"
    >
      {/* Top certification bar */}
      <div className="border-b border-[#FAFBFC]/15">
        <div className="mx-auto flex max-w-7xl flex-col gap-5 px-4 py-8 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-display text-2xl font-black tracking-[-0.03em] text-[#FAFBFC]">
                STICKERPRICE
              </span>
              <span
                role="status"
                aria-live="polite"
                className="font-mono-spec inline-flex items-center gap-2 rounded-[2px] border border-[#FAFBFC]/25 bg-[#FAFBFC]/10 px-2.5 py-1 text-[11px] font-medium uppercase tracking-[0.06em] text-[#FAFBFC]"
              >
                <span
                  aria-hidden="true"
                  className={`h-2 w-2 rounded-full ${
                    waking
                      ? "animate-pulse bg-[#F5C518]"
                      : isOnline
                        ? "animate-pulse bg-[#34B896]"
                        : "bg-[#A3ADB8]"
                  }`}
                />
                {statusLabel}
              </span>
            </div>
            <p className="max-w-xl text-sm leading-relaxed text-[#CBD2D9]">
              Window-sticker certification &amp; colophon. Estimated advertised
              prices grounded in real Cars.com USA listing data.
            </p>
          </div>

          <m.div whileTap={reduced ? undefined : { scale: 0.97 }} className="shrink-0">
            <Link
              href="/estimate"
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-[2px] bg-[#F5C518] px-5 text-sm font-bold text-[#1C2126] transition-opacity hover:opacity-90 sm:w-auto"
            >
              Estimate a Car
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </m.div>
        </div>
      </div>

      {/* Middle 3-column hairline grid */}
      <div className="mx-auto grid max-w-7xl grid-cols-1 divide-y divide-[#FAFBFC]/15 px-4 sm:px-6 lg:grid-cols-12 lg:divide-x lg:divide-y-0 lg:px-8">
        {/* Column 1: Explore */}
        <div className="py-8 lg:col-span-3 lg:pr-8">
          <div className="font-mono-spec mb-4 text-[11px] font-medium uppercase tracking-[0.1em] text-[#A3ADB8]">
            Explore
          </div>
          <ul className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm lg:grid-cols-1">
            {EXPLORE_LINKS.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="inline-flex min-h-10 items-center text-[#E4E7EB] transition-colors hover:text-[#F5C518] hover:underline underline-offset-4"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        {/* Column 2: Model & Data Specs */}
        <div className="py-8 lg:col-span-5 lg:px-8">
          <div className="font-mono-spec mb-4 text-[11px] font-medium uppercase tracking-[0.1em] text-[#A3ADB8]">
            Model &amp; Data Specs
          </div>
          <dl className="divide-y divide-[#FAFBFC]/15 border border-[#FAFBFC]/20 bg-[#FAFBFC]/[0.04] font-mono-spec text-xs">
            <div className="flex items-center justify-between gap-4 px-3.5 py-2.5">
              <dt className="text-[#CBD2D9]">Winning model</dt>
              <dd className="text-right font-semibold text-[#FAFBFC]">
                {metrics ? `${metrics.winner} (${metrics.final_model_class})` : "Loading…"}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 px-3.5 py-2.5">
              <dt className="text-[#CBD2D9]">Untouched test R²</dt>
              <dd className="text-right font-semibold text-[#34B896]">
                {metrics ? metrics.test_scores.R2.toFixed(4) : "—"}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 px-3.5 py-2.5">
              <dt className="text-[#CBD2D9]">Test MAE</dt>
              <dd className="text-right font-semibold text-[#FAFBFC]">
                {metrics ? formatUsd(metrics.test_scores.MAE) : "—"}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 px-3.5 py-2.5">
              <dt className="text-[#CBD2D9]">Clean listings</dt>
              <dd className="text-right font-semibold text-[#FAFBFC]">
                {insights?.data_quality
                  ? `${formatNumber(insights.data_quality.clean_rows)} unique cars`
                  : "—"}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 px-3.5 py-2.5">
              <dt className="text-[#CBD2D9]">Reference year</dt>
              <dd className="text-right font-semibold text-[#FAFBFC]">
                CAR_YEAR = {metrics?.car_year ?? 2026}
              </dd>
            </div>
          </dl>
          <p className="mt-3 text-xs leading-relaxed text-[#CBD2D9]">
            Dataset:{" "}
            <a
              href="https://huggingface.co/datasets/KTHESAT/usa-used-car-market-cars-com"
              target="_blank"
              rel="noreferrer"
              className="text-[#FAFBFC] underline underline-offset-2 hover:text-[#F5C518]"
            >
              KTHESAT/usa-used-car-market-cars-com
            </a>{" "}
            by AutoMarketAPI (KTHESAT STUDIO),{" "}
            <a
              href="https://creativecommons.org/licenses/by/4.0/"
              target="_blank"
              rel="noreferrer"
              className="text-[#FAFBFC] underline underline-offset-2 hover:text-[#F5C518]"
            >
              CC BY 4.0
            </a>
            . Independent project—not affiliated with AutoMarketAPI or Cars.com.
          </p>
        </div>

        {/* Column 3: Project & Developer Credit */}
        <div className="py-8 lg:col-span-4 lg:pl-8">
          <div className="font-mono-spec mb-4 text-[11px] font-medium uppercase tracking-[0.1em] text-[#A3ADB8]">
            Project &amp; Developer Credit
          </div>
          <div className="rounded-[2px] border border-[#FAFBFC]/25 bg-[#FAFBFC]/[0.05] p-5">
            <div className="flex flex-col items-start gap-3.5">
              <div className="w-full border-b border-[#FAFBFC]/15 pb-3.5">
                <img
                  src="/images/nsu-logo-on-dark.svg"
                  alt="Novosibirsk State University logo"
                  className="h-10 w-auto max-w-full object-contain"
                />
              </div>
              <div>
                <div className="font-display text-lg font-extrabold leading-tight text-[#FAFBFC]">
                  Vivek Uraiti
                </div>
                <div className="mt-1 text-sm font-semibold text-[#F5C518]">
                  Novosibirsk State University
                </div>
                <p className="mt-0.5 text-xs leading-relaxed text-[#CBD2D9]">
                  Master&apos;s Project in Artificial Intelligence &amp; Big Data Analytics
                </p>
              </div>
            </div>

            <div className="font-mono-spec mt-4 border-t border-[#FAFBFC]/15 pt-3 text-[11px] leading-relaxed text-[#CBD2D9]">
              Python 3.12 · FastAPI · scikit-learn / LightGBM · Next.js · Motion
            </div>

            <Link
              href="/method#colophon"
              className="mt-3 inline-flex min-h-10 items-center gap-1.5 text-xs font-semibold text-[#FAFBFC] hover:text-[#F5C518] hover:underline underline-offset-4"
            >
              Project Colophon &amp; Methodology
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>

      {/* Bottom certification strip — always high contrast dark/light */}
      <div className="border-t border-[#FAFBFC]/15 bg-[#12161A]">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 pt-5 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] text-xs leading-relaxed text-[#CBD2D9] sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8">
          <p className="max-w-2xl">
            Estimates represent <strong className="text-[#FAFBFC]">estimated advertised prices</strong>{" "}
            from historical Cars.com listings, not guaranteed sale prices or appraisals.
          </p>
          <p className="flex items-start gap-1.5 text-[#E4E7EB] md:shrink-0">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#34B896]" aria-hidden="true" />
            <span>VINs and ZIP codes are never stored, logged, or included in shared links.</span>
          </p>
        </div>
      </div>
    </m.footer>
  );
}
