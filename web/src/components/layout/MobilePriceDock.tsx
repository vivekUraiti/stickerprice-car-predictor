"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, m, useReducedMotion } from "motion/react";
import { ArrowUp, Globe2 } from "lucide-react";
import { useMarket } from "@/lib/MarketContext";
import { formatMoney } from "@/lib/format";
import { OdometerPrice } from "@/components/sticker/OdometerPrice";

interface MobilePriceDockProps {
  vehicleLabel: string;
  price: number | null;
  low: number | null;
  high: number | null;
  loading?: boolean;
  sentinelId?: string;
  formAnchorId?: string;
}

/**
 * Floating thumb-zone sticky price dock (mobile only, <1024px).
 * Springs into view once the visitor scrolls past the primary price readout,
 * offering live price, 70% range pill, 1-tap Jump to Spec, and 1-tap Country Switch.
 */
export function MobilePriceDock({
  vehicleLabel,
  price,
  low,
  high,
  loading = false,
  sentinelId,
  formAnchorId,
}: MobilePriceDockProps) {
  const { market, isRussia, toggleMarket } = useMarket();
  const reduced = useReducedMotion();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      if (sentinelId) {
        const el = document.getElementById(sentinelId);
        if (el) {
          const rect = el.getBoundingClientRect();
          setVisible(rect.bottom < 72);
          return;
        }
      }
      setVisible(window.scrollY > 420);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [sentinelId]);

  const jumpToSpec = () => {
    if (formAnchorId) {
      const target = document.getElementById(formAnchorId);
      if (target) {
        target.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
        return;
      }
    }
    window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
  };

  return (
    <AnimatePresence>
      {visible && (
        <m.aside
          key="mobile-thumb-dock"
          aria-label="Live vehicle price dock"
          initial={reduced ? { opacity: 1 } : { y: 96, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={reduced ? { opacity: 0 } : { y: 96, opacity: 0 }}
          transition={
            reduced
              ? { duration: 0 }
              : { type: "spring", stiffness: 380, damping: 32 }
          }
          className="fixed inset-x-3 bottom-3 z-40 rounded-[2px] border-2 border-frame bg-surface/95 px-3.5 pt-2.5 pb-[calc(0.65rem+env(safe-area-inset-bottom,0px))] shadow-2xl backdrop-blur-md will-change-transform lg:hidden"
        >
          <div className="flex items-center justify-between gap-2.5">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span
                  className={`font-mono-spec shrink-0 rounded-[2px] px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-[0.06em] ${
                    isRussia
                      ? "bg-[#1D4ED8] text-[#F7F6F2]"
                      : "bg-[#00664F] text-[#FAFBFC]"
                  }`}
                >
                  {isRussia ? "RU · ₽" : "US · $"}
                </span>
                <span className="truncate font-mono-spec text-[10px] font-medium uppercase text-ink-muted">
                  {vehicleLabel}
                </span>
              </div>

              {loading ? (
                <div className="mt-1 h-6 w-28 animate-pulse rounded-[2px] bg-hairline" />
              ) : price !== null ? (
                <div className="mt-0.5 flex flex-wrap items-baseline gap-2">
                  <OdometerPrice
                    value={price}
                    market={market}
                    showDelta={false}
                    className="text-lg font-black text-ink"
                  />
                  {low !== null && high !== null && (
                    <span className="font-mono-spec text-[10px] text-ink-muted">
                      {formatMoney(low, market)}–{formatMoney(high, market)}
                    </span>
                  )}
                </div>
              ) : (
                <span className="font-mono-spec text-xs text-ink-muted">Ready</span>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={jumpToSpec}
                aria-label="Jump to vehicle spec controls"
                className="inline-flex min-h-10 items-center gap-1 rounded-[2px] border border-frame bg-subtle px-2.5 font-mono-spec text-[10px] font-semibold uppercase text-ink active:scale-95"
              >
                <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Spec</span>
              </button>
              <button
                type="button"
                onClick={toggleMarket}
                aria-label={`Switch country to ${isRussia ? "USA" : "Russia"}`}
                className="inline-flex min-h-10 items-center gap-1 rounded-[2px] bg-accent px-2.5 font-mono-spec text-[10px] font-bold uppercase text-accent-ink active:scale-95"
              >
                <Globe2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isRussia ? "USA $" : "RU ₽"}</span>
              </button>
            </div>
          </div>
        </m.aside>
      )}
    </AnimatePresence>
  );
}
