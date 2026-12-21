"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, m, useReducedMotion } from "motion/react";
import { formatSignedUsd, formatUsd } from "@/lib/format";

interface OdometerPriceProps {
  value: number;
  className?: string;
  showDelta?: boolean;
}

const DIGITS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];

export function OdometerPrice({
  value,
  className = "",
  showDelta = true,
}: OdometerPriceProps) {
  const reduced = useReducedMotion();
  const prevValueRef = useRef<number | null>(null);
  const [delta, setDelta] = useState<number | null>(null);
  const formatted = formatUsd(value);

  useEffect(() => {
    const prev = prevValueRef.current;
    prevValueRef.current = value;
    if (prev !== null && prev !== value && showDelta) {
      const diff = Math.round(value - prev);
      if (diff !== 0) {
        setDelta(diff);
        const timer = window.setTimeout(() => setDelta(null), 2600);
        return () => window.clearTimeout(timer);
      }
    }
    return undefined;
  }, [value, showDelta]);

  const direction = delta !== null ? (delta < 0 ? "down" : "up") : null;

  if (reduced) {
    return (
      <span className={`inline-flex flex-wrap items-center gap-2 ${className}`}>
        <span className="font-display tabular-nums">{formatted}</span>
        {delta !== null && (
          <span
            className={`font-mono-spec rounded-[2px] px-1.5 py-0.5 text-[11px] font-semibold ${
              delta < 0
                ? "border border-danger bg-danger/10 text-danger"
                : "border border-accent bg-accent/10 text-accent-text"
            }`}
          >
            {formatSignedUsd(delta)}
          </span>
        )}
      </span>
    );
  }

  const chars = formatted.split("");

  return (
    <span className="inline-flex flex-wrap items-center gap-2.5">
      <m.span
        animate={
          direction === "down"
            ? { color: ["var(--ink-primary)", "var(--status-danger)", "var(--ink-primary)"] }
            : direction === "up"
              ? { color: ["var(--ink-primary)", "var(--accent-text)", "var(--ink-primary)"] }
              : undefined
        }
        transition={{ duration: 0.75, ease: "easeOut" }}
        className={`font-display inline-flex items-baseline tabular-nums leading-none ${className}`}
        aria-label={formatted}
      >
        <span className="sr-only">{formatted}</span>
        {chars.map((char, idx) => {
          const digit = Number(char);
          const isDigit = /\d/.test(char);
          if (!isDigit) {
            return (
              <span key={`sep-${idx}-${char}`} aria-hidden="true">
                {char}
              </span>
            );
          }
          return (
            <span
              key={`col-${chars.length - idx}`}
              aria-hidden="true"
              className="relative inline-block h-[1em] overflow-hidden align-baseline"
            >
              <m.span
                className="flex flex-col leading-none will-change-transform"
                initial={false}
                animate={{ y: `${-digit * 10}%` }}
                transition={{
                  type: "spring",
                  stiffness: 180,
                  damping: 24,
                  delay: (chars.length - idx) * 0.025,
                }}
              >
                {DIGITS.map((d) => (
                  <span key={d} className="block h-[1em] leading-none">
                    {d}
                  </span>
                ))}
              </m.span>
            </span>
          );
        })}
      </m.span>

      <AnimatePresence>
        {delta !== null && (
          <m.span
            key={`delta-${value}-${delta}`}
            initial={{ opacity: 0, y: delta < 0 ? -6 : 6, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.94 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className={`font-mono-spec rounded-[2px] border px-1.5 py-0.5 text-[11px] font-semibold ${
              delta < 0
                ? "border-danger bg-danger/10 text-danger"
                : "border-accent bg-accent/10 text-accent-text"
            }`}
          >
            {formatSignedUsd(delta)}
          </m.span>
        )}
      </AnimatePresence>
    </span>
  );
}
