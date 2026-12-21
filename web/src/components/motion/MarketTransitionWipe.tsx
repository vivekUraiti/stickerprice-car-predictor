"use client";

import { AnimatePresence, m, useReducedMotion } from "motion/react";
import { useMarket } from "@/lib/MarketContext";

/**
 * 420ms 2D Ink Curtain Wipe on USA <-> RUSSIA market switch.
 * GPU-composited clip-path sweep with animated editorial vector stamp.
 */
export function MarketTransitionWipe() {
  const { wipe } = useMarket();
  const reduced = useReducedMotion();

  if (reduced) return null;

  const isRu = wipe?.target === "ru";
  const bgColor = isRu ? "#1D4ED8" : "#00664F";
  const badgeBg = isRu ? "#D97706" : "#F5C518";
  const badgeInk = isRu ? "#FFFFFF" : "#1C2126";

  return (
    <AnimatePresence>
      {wipe?.active && (
        <m.div
          key={`market-wipe-${wipe.id}`}
          aria-hidden="true"
          initial={{ clipPath: "polygon(0% 0%, 0% 0%, 0% 100%, 0% 100%)" }}
          animate={{
            clipPath: [
              "polygon(0% 0%, 0% 0%, 0% 100%, 0% 100%)",
              "polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)",
              "polygon(100% 0%, 100% 0%, 100% 100%, 100% 100%)",
            ],
          }}
          transition={{
            duration: 0.42,
            times: [0, 0.47, 1],
            ease: [0.76, 0, 0.24, 1],
          }}
          style={{ backgroundColor: bgColor }}
          className="pointer-events-none fixed inset-0 z-[95] flex items-center justify-center text-[#FAFBFC] will-change-[clip-path]"
        >
          {/* Technical registration crosshairs */}
          <div className="flex flex-col items-center gap-3 px-6 text-center">
            <m.div
              initial={{ scale: 0.88, opacity: 0 }}
              animate={{ scale: [0.88, 1, 0.96], opacity: [0, 1, 0] }}
              transition={{ duration: 0.4, times: [0, 0.48, 1], ease: "easeOut" }}
              className="flex flex-col items-center gap-2.5 will-change-transform"
            >
              <span
                style={{ backgroundColor: badgeBg, color: badgeInk }}
                className="font-mono-spec rounded-[2px] px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.14em]"
              >
                {isRu ? "ПТС DOSSIER · RUB · KM" : "MONRONEY STICKER · USD · MI"}
              </span>
              <div className="font-display text-3xl font-black tracking-[-0.03em] sm:text-5xl">
                {isRu ? "RUSSIA MARKET · ₽" : "USA MARKET · $"}
              </div>
              <svg
                viewBox="0 0 220 12"
                fill="none"
                className="h-3 w-44 text-[#FAFBFC]/80"
              >
                <m.line
                  x1="4"
                  y1="6"
                  x2="216"
                  y2="6"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.24, ease: "easeOut" }}
                />
                <line x1="4" y1="2" x2="4" y2="10" stroke="currentColor" strokeWidth="1.5" />
                <line x1="216" y1="2" x2="216" y2="10" stroke="currentColor" strokeWidth="1.5" />
              </svg>
            </m.div>
          </div>
        </m.div>
      )}
    </AnimatePresence>
  );
}
