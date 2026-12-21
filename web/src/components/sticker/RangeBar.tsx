"use client";

import { m, useReducedMotion } from "motion/react";
import { formatUsd } from "@/lib/format";

interface RangeBarProps {
  estimate: number;
  low: number;
  high: number;
  coveragePct: number;
}

export function RangeBar({ estimate, low, high, coveragePct }: RangeBarProps) {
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
        <span>Typical {coveragePct}% test-error band</span>
        <span className="font-mono-spec font-semibold text-ink">
          {formatUsd(low)} – {formatUsd(high)}
        </span>
      </div>

      <div className="relative h-5 w-full rounded-[2px] border border-hairline bg-subtle">
        <m.div
          className="absolute bottom-0 top-0 border-x-2 border-accent bg-accent/25 will-change-transform"
          style={{ left: `${leftPct}%`, width: `${widthPct}%`, transformOrigin: "left" }}
          initial={reduced ? false : { scaleX: 0, opacity: 0.35 }}
          animate={{ scaleX: 1, opacity: 1 }}
          transition={
            reduced
              ? { duration: 0 }
              : { duration: 0.55, ease: [0.22, 1, 0.36, 1], delay: 0.12 }
          }
        />
        <m.div
          className="absolute -top-0.5 bottom-[-2px] w-0.5 origin-bottom bg-ink will-change-transform"
          style={{ left: `${markerPct}%` }}
          initial={reduced ? false : { scaleY: 0, opacity: 0 }}
          animate={{ scaleY: 1, opacity: 1 }}
          transition={
            reduced
              ? { duration: 0 }
              : { type: "spring", stiffness: 420, damping: 26, delay: 0.52 }
          }
          aria-hidden="true"
        />
      </div>

      <div className="font-mono-spec flex justify-between gap-2 text-[11px] text-ink-muted">
        <span>Low {formatUsd(low)}</span>
        <span className="text-ink font-medium">Est. {formatUsd(estimate)}</span>
        <span>High {formatUsd(high)}</span>
      </div>
    </div>
  );
}
