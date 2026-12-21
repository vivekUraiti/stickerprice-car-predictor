"use client";

import { useEffect, useState } from "react";
import { m } from "motion/react";
import { usePressContext } from "./PressContext";

const ODOMETER_DURATION_MS = 760;
const SAFETY_TIMEOUT_MS = 1300;
const PRESS_EASE = [0.76, 0, 0.24, 1] as const;
const DRAW_EASE = [0.22, 1, 0.36, 1] as const;

export function MonroneyPreloader() {
  const { preloaderPhase, beginExit, markDone } = usePressContext();
  const [pct, setPct] = useState(0);

  const visible = preloaderPhase === "running" || preloaderPhase === "exiting";

  useEffect(() => {
    if (preloaderPhase !== "running") return;

    let rafId = 0;
    const start = performance.now();

    const tick = (now: number) => {
      const elapsed = now - start;
      const t = Math.min(1, elapsed / ODOMETER_DURATION_MS);
      // Ease-out cubic so the odometer accelerates briskly and lands cleanly at 100%
      const eased = 1 - Math.pow(1 - t, 3);
      const next = Math.round(eased * 100);
      setPct(next);

      if (t < 1) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        beginExit(false);
      }
    };

    rafId = window.requestAnimationFrame(tick);

    const safety = window.setTimeout(() => {
      setPct(100);
      beginExit(false);
    }, SAFETY_TIMEOUT_MS);

    const handleKey = () => {
      setPct(100);
      beginExit(true);
    };

    window.addEventListener("keydown", handleKey, { once: true });

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(safety);
      window.removeEventListener("keydown", handleKey);
    };
  }, [preloaderPhase, beginExit]);

  if (!visible) return null;

  const formattedPct = String(pct).padStart(3, "0");
  const progressScale = pct / 100;

  return (
    <m.div
      role="dialog"
      aria-modal="true"
      aria-label="StickerPrice loading screen — press any key or click to skip"
      initial={{ y: "0%" }}
      animate={{ y: preloaderPhase === "exiting" ? "-100%" : "0%" }}
      transition={{ duration: 0.55, ease: PRESS_EASE }}
      onAnimationComplete={() => {
        if (preloaderPhase === "exiting") {
          markDone();
        }
      }}
      onClick={() => {
        setPct(100);
        beginExit(true);
      }}
      className="press-grid-bg fixed inset-0 z-[100] flex cursor-pointer flex-col items-center justify-center bg-canvas px-6 text-ink select-none will-change-transform"
    >
      {/* Corner blueprint crop marks */}
      <span
        aria-hidden="true"
        className="font-mono-spec pointer-events-none fixed left-5 top-5 text-sm leading-none text-[var(--press-crop)]"
      >
        +
      </span>
      <span
        aria-hidden="true"
        className="font-mono-spec pointer-events-none fixed right-5 top-5 text-sm leading-none text-[var(--press-crop)]"
      >
        +
      </span>
      <span
        aria-hidden="true"
        className="font-mono-spec pointer-events-none fixed bottom-5 left-5 text-sm leading-none text-[var(--press-crop)]"
      >
        +
      </span>
      <span
        aria-hidden="true"
        className="font-mono-spec pointer-events-none fixed bottom-5 right-5 text-sm leading-none text-[var(--press-crop)]"
      >
        +
      </span>

      <div className="flex w-full max-w-md flex-col items-center gap-6">
        {/* Minimal SVG line-draw Monroney sedan outline */}
        <svg
          viewBox="0 0 320 106"
          fill="none"
          aria-hidden="true"
          className="h-auto w-64 sm:w-80"
        >
          {/* Ground datum */}
          <m.line
            x1="8"
            y1="86"
            x2="312"
            y2="86"
            stroke="currentColor"
            strokeOpacity="0.28"
            strokeWidth="1.2"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.45, ease: DRAW_EASE }}
          />
          {/* Body silhouette */}
          <m.path
            d="M26 75 L26 60 Q28 52 41 49 L79 43 Q102 24 133 22 L198 22 Q224 23 247 42 L278 47 Q294 50 296 61 L296 74 Q295 78 289 78 L268 78 A21 21 0 0 0 226 78 L106 78 A21 21 0 0 0 64 78 L33 78 Q27 78 26 75 Z"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.68, ease: DRAW_EASE }}
          />
          {/* Forest-green shoulder crease */}
          <m.path
            d="M46 56 L276 54"
            stroke="var(--press-accent)"
            strokeWidth="1.8"
            strokeLinecap="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.56, delay: 0.12, ease: DRAW_EASE }}
          />
          {/* Cabin windows */}
          <m.path
            d="M90 43 Q109 28 134 26 L158 26 L158 43 Z M164 26 L196 26 Q217 27 235 43 L164 43 Z"
            stroke="currentColor"
            strokeOpacity="0.6"
            strokeWidth="1.1"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.58, delay: 0.14, ease: DRAW_EASE }}
          />
          {/* Rear wheel */}
          <m.circle
            cx="85"
            cy="75"
            r="14.5"
            stroke="currentColor"
            strokeWidth="1.8"
            fill="var(--bg-canvas)"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.5, delay: 0.1, ease: DRAW_EASE }}
          />
          <circle cx="85" cy="75" r="3" fill="var(--press-accent)" />
          {/* Front wheel */}
          <m.circle
            cx="247"
            cy="75"
            r="14.5"
            stroke="currentColor"
            strokeWidth="1.8"
            fill="var(--bg-canvas)"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.5, delay: 0.14, ease: DRAW_EASE }}
          />
          <circle cx="247" cy="75" r="3" fill="var(--press-accent)" />
        </svg>

        {/* Tabular-numeral odometer counter */}
        <div className="flex w-full flex-col items-center gap-3">
          <div className="font-display text-4xl font-black leading-none tracking-[-0.04em] tabular-nums text-ink sm:text-5xl">
            {formattedPct}
            <span className="ml-0.5 text-2xl font-bold text-[var(--press-accent)] sm:text-3xl">
              %
            </span>
          </div>

          <div className="h-[2px] w-full max-w-xs overflow-hidden bg-hairline">
            <div
              className="h-full w-full origin-left bg-[var(--press-accent)] will-change-transform"
              style={{ transform: `scaleX(${progressScale})` }}
            />
          </div>

          <p className="font-mono-spec text-center text-[10px] font-medium uppercase tracking-[0.14em] text-ink-muted sm:text-[11px]">
            STICKERPRICE · CALIBRATING LGBM MODEL · CAR_YEAR 2026
          </p>
        </div>
      </div>

      <span className="font-mono-spec pointer-events-none fixed bottom-6 text-[10px] uppercase tracking-[0.14em] text-ink-muted/70">
        Click or press any key to skip
      </span>
    </m.div>
  );
}
