"use client";

import { m, useReducedMotion } from "motion/react";
import { formatMoney } from "@/lib/format";
import type { MarketId } from "@/lib/types";

interface RangeBarProps {
  estimate: number;
  low: number;
  high: number;
  coveragePct: number;
  market?: MarketId;
}

export function RangeBar({
  estimate,
  low,
  high,
  coveragePct,
  market = "us",
}: RangeBarProps) {
  const reduced = useReducedMotion();
  const span = Math.max(high - low, 1);
  const pad = span * 0.18;
  const domainMin = Math.max(0, low - pad);
  const domainMax = high + pad;
  const total = Math.max(domainMax - domainMin, 1);

  const leftPct = ((low - domainMin) / total) * 100;
  const widthPct = Math.max(((high - low) / total) * 100, 4);
  const markerPct = Math.min(100, Math.max(0, ((estimate - domainMin) / total) * 100));

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
        <span>Empirical {coveragePct}% test-error caliper (P15–P85)</span>
        <span className="font-mono-spec font-semibold text-ink">
          {formatMoney(low, market)} – {formatMoney(high, market)}
        </span>
      </div>

      <div className="relative h-5 w-full rounded-[2px] border border-hairline bg-subtle">
        {/* Subtle caliper ruler subdivisions */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-2 top-1/2 -translate-y-1/2 border-t border-dashed border-ink/15"
        />
        <m.div
          className="absolute bottom-0 top-0 border-x-2 border-accent bg-accent/25 will-change-transform"
          style={{ left: `${leftPct}%`, width: `${widthPct}%`, transformOrigin: "left" }}
          initial={reduced ? false : { scaleX: 0, opacity: 0.35 }}
          animate={{ scaleX: 1, opacity: 1 }}
          transition={
            reduced
              ? { duration: 0 }
              : { duration: 0.5, ease: [0.22, 1, 0.36, 1], delay: 0.08 }
          }
        >
          {/* Left & right caliper jaw ticks */}
          <span
            aria-hidden="true"
            className="absolute -left-[3px] -top-1 h-1.5 w-1.5 bg-accent"
          />
          <span
            aria-hidden="true"
            className="absolute -right-[3px] -top-1 h-1.5 w-1.5 bg-accent"
          />
        </m.div>
        <m.div
          className="absolute -top-1 bottom-[-3px] w-0.5 origin-bottom bg-ink will-change-transform"
          style={{ left: `${markerPct}%` }}
          initial={reduced ? false : { scaleY: 0, opacity: 0 }}
          animate={{ scaleY: 1, opacity: 1 }}
          transition={
            reduced
              ? { duration: 0 }
              : { type: "spring", stiffness: 430, damping: 26, delay: 0.36 }
          }
          aria-hidden="true"
        />
      </div>

      <div className="font-mono-spec flex justify-between gap-2 text-[11px] text-ink-muted">
        <span>P15 {formatMoney(low, market)}</span>
        <span className="font-medium text-ink">Est. {formatMoney(estimate, market)}</span>
        <span>P85 {formatMoney(high, market)}</span>
      </div>
    </div>
  );
}
