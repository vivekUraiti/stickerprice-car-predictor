"use client";

import { useMemo } from "react";
import { useMarket } from "@/lib/MarketContext";
import type { InsightsData, MetricsData } from "@/lib/types";
import { buildStoryModelData } from "./storyData";

interface StaticStoryFallbackProps {
  insights: InsightsData | null;
  metrics: MetricsData | null;
}

export function StaticStoryFallback({ insights, metrics }: StaticStoryFallbackProps) {
  const { market, isRussia } = useMarket();
  const data = useMemo(
    () => buildStoryModelData(insights, metrics, market),
    [insights, metrics, market]
  );

  const chamberBg = isRussia ? "#0E131E" : "#11161B";
  const chamberBorder = isRussia ? "#243045" : "#2A333D";
  const accent = isRussia ? "#60A5FA" : "#34B896";
  const signal = isRussia ? "#D97706" : "#F5C518";

  return (
    <section
      aria-label="5-stage automotive inspection pipeline"
      className="border-y border-hairline bg-canvas py-10"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div
          className="overflow-hidden rounded-[2px] border-2 border-frame"
          style={{
            backgroundColor: chamberBg,
            boxShadow: `inset 0 0 0 1px ${chamberBorder}`,
          }}
        >
          {/* Chamber top header bar */}
          <div
            className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2.5 font-mono-spec text-[10px] uppercase tracking-[0.12em]"
            style={{ borderColor: chamberBorder }}
          >
            <div className="flex items-center gap-2 text-slate-100">
              <span
                aria-hidden="true"
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: accent }}
              />
              <span className="font-bold">
                {isRussia
                  ? "ПТС TELEMETRY CHAMBER · 01–05"
                  : "MONRONEY X-RAY CHAMBER · 01–05"}
              </span>
            </div>
            <span style={{ color: signal }}>
              {isRussia ? "DROM.RU · RUB" : "CARS.COM · USD"}
            </span>
          </div>

          {/* 5-Stage Architectural Inspection Grid */}
          <div
            className="grid grid-cols-1 divide-y sm:grid-cols-2 lg:grid-cols-5 lg:divide-x lg:divide-y-0"
            style={{ borderColor: chamberBorder }}
          >
            {data.beats.map((beat, idx) => (
              <article
                key={`${market}-${beat.index}`}
                className="flex flex-col justify-between gap-3 p-4"
                style={{
                  borderColor: chamberBorder,
                }}
              >
                <div>
                  <div className="flex items-baseline justify-between gap-2">
                    <span
                      className="font-display text-2xl font-black leading-none"
                      style={{ color: idx === 4 ? signal : accent }}
                    >
                      {beat.index}
                    </span>
                    <span className="font-mono-spec text-[9px] uppercase tracking-[0.08em] text-slate-400">
                      {beat.shortLabel}
                    </span>
                  </div>
                  <h3 className="mt-2 font-display text-sm font-bold leading-snug text-slate-100">
                    {beat.title}
                  </h3>
                  <div
                    className="mt-1.5 font-mono-spec text-sm font-bold"
                    style={{ color: idx === 4 ? signal : accent }}
                  >
                    {beat.metric}
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-slate-400">
                    {beat.detail}
                  </p>
                </div>

                <div className="flex flex-wrap gap-1.5 pt-2">
                  {beat.chips.slice(0, 2).map((chip) => (
                    <span
                      key={`${beat.index}-${chip.label}`}
                      className="inline-flex items-baseline gap-1 rounded-[2px] border px-1.5 py-0.5 font-mono-spec text-[9.5px] text-slate-200"
                      style={{ borderColor: chamberBorder }}
                    >
                      <span className="uppercase text-slate-400">{chip.label}</span>
                      <span className="font-bold">{chip.value}</span>
                    </span>
                  ))}
                </div>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
