"use client";

import { m, useReducedMotion } from "motion/react";
import { useMarket } from "@/lib/MarketContext";
import type { MarketId } from "@/lib/types";

interface MarketSwitcherProps {
  compact?: boolean;
  layoutNamespace?: string;
}

const MARKETS: Array<{
  id: MarketId;
  shortLabel: string;
  fullLabel: string;
  currency: string;
}> = [
  { id: "us", shortLabel: "USA · $", fullLabel: "USA · $ USD", currency: "USD" },
  { id: "ru", shortLabel: "RU · ₽", fullLabel: "RUSSIA · ₽ RUB", currency: "RUB" },
];

export function MarketSwitcher({
  compact = false,
  layoutNamespace = "header",
}: MarketSwitcherProps) {
  const { market, switchMarket } = useMarket();
  const reduced = useReducedMotion();

  return (
    <div
      role="radiogroup"
      aria-label="Select country market model"
      className="inline-flex items-center rounded-[2px] border border-frame bg-subtle p-0.5"
    >
      {MARKETS.map((item) => {
        const active = market === item.id;
        return (
          <button
            key={item.id}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => switchMarket(item.id)}
            className={`relative inline-flex min-h-9 items-center justify-center rounded-[2px] px-2.5 font-mono-spec text-[11px] font-bold uppercase tracking-[0.05em] transition-colors sm:px-3 ${
              active ? "text-accent-ink" : "text-ink-muted hover:text-ink"
            }`}
          >
            {active && (
              <m.span
                layoutId={`market-active-pill-${layoutNamespace}`}
                transition={
                  reduced
                    ? { duration: 0 }
                    : { type: "spring", stiffness: 460, damping: 34 }
                }
                className="absolute inset-0 rounded-[2px] bg-accent"
              />
            )}
            <span className="relative z-10">
              {compact ? item.shortLabel : (
                <>
                  <span className="sm:hidden">{item.shortLabel}</span>
                  <span className="hidden sm:inline">{item.fullLabel}</span>
                </>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}
