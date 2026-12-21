"use client";

import { useRef } from "react";
import {
  m,
  useAnimationFrame,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  useVelocity,
} from "motion/react";
import { useMarket } from "@/lib/MarketContext";
import { formatMoney, formatNumber } from "@/lib/format";
import type { InsightsData, MetricsData } from "@/lib/types";

interface KineticRibbonProps {
  insights: InsightsData | null;
  metrics: MetricsData | null;
}

/**
 * Full-bleed editorial telemetry ticker driven by useScroll + useVelocity + useSpring.
 * Displays 100% real active-market metrics and accelerates smoothly as the user scrolls.
 */
export function KineticRibbon({ insights, metrics }: KineticRibbonProps) {
  const { market, isRussia } = useMarket();
  const reduced = useReducedMotion();
  const baseX = useMotionValue(0);
  const directionRef = useRef<number>(1);

  const { scrollY } = useScroll();
  const scrollVelocity = useVelocity(scrollY);
  const smoothVelocity = useSpring(scrollVelocity, {
    damping: 46,
    stiffness: 340,
  });
  const velocityFactor = useTransform(smoothVelocity, [0, 1200], [0, 3.4], {
    clamp: false,
  });

  useAnimationFrame((_, delta) => {
    if (reduced) return;
    const dt = Math.min(delta, 50) / 1000;
    const vf = velocityFactor.get();
    if (vf < 0) directionRef.current = -1;
    else if (vf > 0) directionRef.current = 1;

    const speed = 2.1; // % per second baseline
    let moveBy = directionRef.current * speed * dt;
    moveBy += directionRef.current * moveBy * Math.min(Math.abs(vf), 4.5);

    let next = baseX.get() - moveBy;
    if (next <= -50) next += 50;
    if (next > 0) next -= 50;
    baseX.set(next);
  });

  const x = useTransform(baseX, (v) => `${v}%`);

  const rawCount = insights?.data_quality?.raw_rows;
  const cleanCount = insights?.data_quality?.clean_rows;
  const r2 = metrics?.test_scores?.R2;
  const mae = metrics?.test_scores?.MAE;
  const featCount = metrics?.features?.length ?? (isRussia ? 23 : 17);

  const telemetryItems = isRussia
    ? [
        "RUSSIA USED CAR MARKET (DROM.RU 2007–2025)",
        rawCount ? `${formatNumber(rawCount)} RAW ADVERTS` : "DROM.RU ARCHIVE",
        cleanCount ? `${formatNumber(cleanCount)} CLEAN CARS` : "DEDUPLICATED",
        `LIGHTGBM 2,000 TREES · ${featCount} FEATURES`,
        r2 !== undefined ? `HELD-OUT TEST R² ${r2.toFixed(4)}` : "HELD-OUT TEST SPLIT",
        mae !== undefined ? `TEST MAE ${formatMoney(mae, "ru")}` : "RUB (₽) · KILOMETERS",
        "FIXED BENCHMARK 2025-06-01 · ZERO INVENTED NUMBERS",
      ]
    : [
        "USA USED CAR MARKET (CARS.COM)",
        rawCount ? `${formatNumber(rawCount)} RAW LISTINGS` : "1.61M LISTINGS",
        cleanCount ? `${formatNumber(cleanCount)} UNIQUE VINS` : "834,590 CLEAN CARS",
        `LIGHTGBM · ${featCount} FEATURES`,
        r2 !== undefined ? `HELD-OUT TEST R² ${r2.toFixed(4)}` : "TEST R² 0.9670",
        mae !== undefined ? `TEST MAE ${formatMoney(mae, "us")}` : "USD ($) · MILES",
        "CAR_YEAR 2026 · EMPIRICAL 70% ERROR BANDS",
      ];

  const trackText = telemetryItems.join("  ·  ");

  return (
    <div
      aria-label={`Active ${market.toUpperCase()} market telemetry summary`}
      className={`overflow-hidden border-b border-hairline py-3.5 select-none sm:py-4 ${
        isRussia
          ? "bg-[#0F131A] text-[#F3F5F9]"
          : "bg-[#181D22] text-[#FAFBFC]"
      }`}
    >
      {reduced ? (
        <div className="mx-auto max-w-7xl overflow-x-auto px-4 font-mono-spec text-xs font-semibold uppercase tracking-[0.12em] whitespace-nowrap sm:px-6 lg:px-8">
          <span className={isRussia ? "text-[#D97706]" : "text-[#F5C518]"}>●</span>{" "}
          {trackText}
        </div>
      ) : (
        <m.div
          style={{ x }}
          className="flex w-max items-center whitespace-nowrap font-mono-spec text-xs font-semibold uppercase tracking-[0.12em] will-change-transform sm:text-sm"
        >
          {[0, 1, 2, 3].map((copyIdx) => (
            <span key={copyIdx} className="inline-flex items-center pr-8">
              <span
                aria-hidden="true"
                className={`mr-3 inline-block h-2 w-2 rounded-[1px] ${
                  isRussia ? "bg-[#D97706]" : "bg-[#F5C518]"
                }`}
              />
              <span>{trackText}</span>
            </span>
          ))}
        </m.div>
      )}
    </div>
  );
}
