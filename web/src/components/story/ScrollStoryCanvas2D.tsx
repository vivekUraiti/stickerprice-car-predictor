"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  m,
  type MotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "motion/react";
import { useMarket } from "@/lib/MarketContext";
import { formatMoney, formatNumber } from "@/lib/format";
import type { InsightsData, MetricsData } from "@/lib/types";
import { StaticStoryFallback } from "./StaticStoryFallback";

interface ScrollStoryCanvas2DProps {
  insights: InsightsData | null;
  metrics: MetricsData | null;
}

interface Particle {
  x0: number;
  y0: number;
  lane: number;
  keepRatio: number;
  seed: number;
  clusterY: number;
}

interface BeatCopy {
  index: string;
  title: string;
  metric: string;
  detail: string;
}

const DESKTOP_PARTICLES = 1500;
const MOBILE_PARTICLES = 640;

function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(a: number, b: number, x: number): number {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}

function StoryBeatOverlay({
  beat,
  index,
  progress,
  isMobile,
}: {
  beat: BeatCopy;
  index: number;
  progress: MotionValue<number>;
  isMobile: boolean;
}) {
  const start = index * 0.2;
  const end = start + 0.2;
  const fadeIn = Math.max(0, start + 0.03);
  const fadeOut = Math.min(1, end - 0.03);
  const shift = isMobile ? 10 : 18;

  const opacity = useTransform(
    progress,
    index === 0
      ? [0, fadeOut, Math.min(1, end + 0.02)]
      : index === 4
        ? [Math.max(0, start - 0.02), fadeIn, 1]
        : [Math.max(0, start - 0.02), fadeIn, fadeOut, Math.min(1, end + 0.02)],
    index === 0 ? [1, 1, 0] : index === 4 ? [0, 1, 1] : [0, 1, 1, 0]
  );

  const y = useTransform(
    progress,
    index === 0
      ? [0, fadeOut, end]
      : index === 4
        ? [start, fadeIn, 1]
        : [start, fadeIn, fadeOut, end],
    index === 0 ? [0, 0, -shift] : index === 4 ? [shift, 0, 0] : [shift, 0, 0, -shift]
  );

  return (
    <m.div
      style={{ opacity, y }}
      className="pointer-events-none absolute inset-0 flex flex-col justify-start space-y-2.5 will-change-transform md:justify-center md:space-y-3.5"
    >
      <div className="flex items-baseline gap-3">
        <span className="font-display text-3xl font-black leading-none tracking-[-0.04em] text-accent-text sm:text-4xl">
          {beat.index}
        </span>
        <span className="font-mono-spec text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
          / 05 · PIPELINE STAGE
        </span>
      </div>

      {/* Self-drawing SVG hairline caliper */}
      <svg
        viewBox="0 0 240 10"
        fill="none"
        aria-hidden="true"
        className="h-2.5 w-48 text-accent-text"
      >
        <m.line
          x1="2"
          y1="5"
          x2="238"
          y2="5"
          stroke="currentColor"
          strokeWidth="1.4"
          style={{ pathLength: progress }}
        />
        <line x1="2" y1="1" x2="2" y2="9" stroke="currentColor" strokeWidth="1.4" />
        <line x1="238" y1="1" x2="238" y2="9" stroke="currentColor" strokeWidth="1.4" />
      </svg>

      <h2 className="font-display text-2xl font-black leading-[1.08] tracking-[-0.03em] text-ink sm:text-3xl lg:text-4xl">
        {beat.title}
      </h2>
      <div className="font-mono-spec text-xl font-semibold text-accent-text sm:text-2xl lg:text-3xl">
        {beat.metric}
      </div>
      <p className="prose-measure text-sm leading-relaxed text-ink-muted sm:text-base">
        {beat.detail}
      </p>
    </m.div>
  );
}

function ScrollStoryCanvas2DAnimated({ insights, metrics }: ScrollStoryCanvas2DProps) {
  const { market, isRussia } = useMarket();
  const [isMobile, setIsMobile] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const progressRef = useRef(0);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  const funnel = insights?.cleaning_funnel ?? [];
  const rawRows = funnel[0]?.rows;
  const cleanRows = funnel[funnel.length - 1]?.rows;
  const filterCount = funnel.length > 1 ? funnel.length - 1 : 0;
  const keptFraction =
    rawRows !== undefined && cleanRows !== undefined && rawRows > 0
      ? cleanRows / rawRows
      : isRussia
        ? 0.78
        : 0.52;
  const featureCount = metrics?.features?.length ?? (isRussia ? 23 : 17);
  const modelCount = metrics?.leaderboard?.length ?? (isRussia ? 9 : 8);
  const samplePrice = isRussia
    ? insights?.sample_car_check?.estimated_price_rub
    : insights?.sample_car_check?.estimated_price_usd;

  const beats = useMemo<BeatCopy[]>(() => {
    if (isRussia) {
      return [
        {
          index: "01",
          title: "Raw Drom.ru archive (2007–2025)",
          metric: rawRows !== undefined ? `${formatNumber(rawRows)} adverts` : "Loading…",
          detail:
            "Every geometric ink dot represents thousands of Russian Drom.ru vehicle listings spanning 19 years of market inflation, imports, and regional price shifts.",
        },
        {
          index: "02",
          title: "Checkpoints reject noisy adverts",
          metric:
            cleanRows !== undefined
              ? `${formatNumber(cleanRows)} kept (${(keptFraction * 100).toFixed(1)}%)`
              : "Loading…",
          detail: `${filterCount || 5} deterministic rules enforce ₽50,000–₽50,000,000 bounds, production year 1980+, known advert date, and deduplicate repeated URLs and duplicate cars.`,
        },
        {
          index: "03",
          title: `Engineered into ${featureCount} ПТС signals`,
          metric: "Fixed 2025-06-01 benchmark",
          detail:
            "10 median-imputed numeric signals (year, age at advert, listing_time, km, km/year, litres, hp, generation, restyling, needs_repair) plus 13 target-encoded Russian attributes.",
        },
        {
          index: "04",
          title: `${modelCount} candidate architectures`,
          metric: "Winner: LightGBM (2,000 trees)",
          detail:
            "Split 70/15/15 (seed 42). The tuned 2,000-tree LGBMRegressor fits all training + validation records while holding the 15% test split completely untouched.",
        },
        {
          index: "05",
          title: "Calibrated rouble estimate",
          metric:
            samplePrice !== undefined
              ? `2018 Camry: ${formatMoney(samplePrice, "ru")}`
              : metrics
                ? `Test R² ${metrics.test_scores.R2.toFixed(4)}`
                : "expm1 -> RUB",
          detail:
            "Log-rouble predictions transform via expm1 into RUB and pair with empirical P15–P85 test-set residual calipers for that price tier.",
        },
      ];
    }

    return [
      {
        index: "01",
        title: "Raw Cars.com listings",
        metric: rawRows !== undefined ? `${formatNumber(rawRows)} rows` : "Loading…",
        detail:
          "Every dot represents a slice of USA marketplace rows before removing new-car inventory, price outliers, malformed VINs, and duplicate listings.",
      },
      {
        index: "02",
        title: "Cleaning funnel removes noise",
        metric:
          cleanRows !== undefined
            ? `${formatNumber(cleanRows)} kept (${(keptFraction * 100).toFixed(1)}%)`
            : "Loading…",
        detail: `${filterCount || 6} exact notebook rules keep used cars priced $1,000–$250,000, model year 1990+, mileage 1–400,000 mi, and one row per valid 17-character VIN.`,
      },
      {
        index: "03",
        title: `Sorted into ${featureCount} features`,
        metric: `CAR_YEAR = ${metrics?.car_year ?? 2026}`,
        detail:
          "Listings organize across 6 numeric signals (year, age, mileage, miles/year, MSRP, missing flag) and 11 target-encoded labels including VIN prefix and 3-digit ZIP region.",
      },
      {
        index: "04",
        title: `${modelCount} competing models race`,
        metric: metrics ? `Winner: ${metrics.winner}` : "Validation split",
        detail:
          "Evaluated on identical splits (70/15/15, seed 42). Gradient boosting models compress prediction spread far tighter than linear or baseline rules.",
      },
      {
        index: "05",
        title: "Settled into one sticker price",
        metric:
          samplePrice !== undefined
            ? `Camry SE: ${formatMoney(samplePrice, "us")}`
            : metrics
              ? `Test R² ${metrics.test_scores.R2.toFixed(4)}`
              : "expm1 -> USD",
        detail:
          "Log-price predictions convert back to USD via expm1 and pair with the empirical 15th–85th percentile test-error band for that price tier.",
      },
    ];
  }, [
    isRussia,
    rawRows,
    cleanRows,
    keptFraction,
    filterCount,
    featureCount,
    modelCount,
    metrics,
    samplePrice,
  ]);

  const particleCount = isMobile ? MOBILE_PARTICLES : DESKTOP_PARTICLES;

  const particles = useMemo<Particle[]>(() => {
    const rng = seededRandom(isRussia ? 1042 : 42);
    const list: Particle[] = [];
    for (let i = 0; i < particleCount; i++) {
      list.push({
        x0: rng(),
        y0: rng(),
        lane: i % Math.max(featureCount, 1),
        keepRatio: i / particleCount,
        seed: rng(),
        clusterY: rng(),
      });
    }
    return list;
  }, [particleCount, featureCount, isRussia]);

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start start", "end end"],
  });

  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 150,
    damping: 30,
    mass: 0.25,
  });

  const drawFrame = (p: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(rect.width, 280);
    const h = Math.max(rect.height, 220);
    if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const isDark = document.documentElement.classList.contains("dark");
    const bg = isRussia
      ? isDark
        ? "#0B0E14"
        : "#ECEAE3"
      : isDark
        ? "#161A1E"
        : "#F1F3F5";
    const ink = isRussia
      ? isDark
        ? "#F3F5F9"
        : "#14171C"
      : isDark
        ? "#FAFBFC"
        : "#1C2126";
    const muted = isRussia
      ? isDark
        ? "#3D4B63"
        : "#A9B0BC"
      : isDark
        ? "#4A5460"
        : "#B8C0C7";
    const accent = isRussia
      ? isDark
        ? "#60A5FA"
        : "#1D4ED8"
      : isDark
        ? "#34B896"
        : "#00664F";
    const signal = isRussia ? "#D97706" : "#F5C518";
    const danger = isDark ? "#F26B5B" : "#C8331F";

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Editorial blueprint grid lines
    ctx.strokeStyle = isDark ? "rgba(255,255,255,0.06)" : "rgba(20,23,28,0.075)";
    ctx.lineWidth = 1;
    const gridCols = isMobile ? 4 : 6;
    for (let g = 1; g < gridCols; g++) {
      const gx = (w / gridCols) * g;
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, h);
      ctx.stroke();
    }

    const tClean = smoothstep(0.16, 0.34, p);
    const tLanes = smoothstep(0.36, 0.56, p);
    const tModels = smoothstep(0.58, 0.78, p);
    const tConverge = smoothstep(0.8, 0.96, p);

    const padX = w * 0.08;
    const padY = h * 0.12;
    const innerW = w - padX * 2;
    const innerH = h - padY * 2;
    const cx = w * 0.5;
    const cy = h * 0.5;
    const laneDenom = Math.max(featureCount - 1, 1);
    const modelDenom = Math.max(modelCount - 1, 1);
    const numericCount = isRussia ? 10 : 6;

    for (let i = 0; i < particles.length; i++) {
      const pt = particles[i];
      const isKept = pt.keepRatio <= keptFraction;

      let x = padX + pt.x0 * innerW;
      let y = padY + pt.y0 * innerH;
      let alpha = 0.65;
      let color = isDark ? "#9AA5B1" : "#4B5560";
      let radius = isMobile ? 2.0 : 2.2;

      if (!isKept) {
        y = y + tClean * (h * 0.45 + pt.seed * 70);
        alpha = 0.65 * (1 - tClean);
        color = danger;
        if (alpha <= 0.02) continue;
      } else {
        if (tClean > 0) {
          color = ink;
          alpha = 0.65 + tClean * 0.2;
        }

        if (tLanes > 0) {
          const laneX = padX + (pt.lane / laneDenom) * innerW;
          const laneY = padY + pt.y0 * innerH;
          x = x + (laneX - x) * tLanes;
          y = y + (laneY - y) * tLanes;
          if (pt.lane < numericCount) {
            color = accent;
          }
        }

        if (tModels > 0) {
          const modelBand = pt.lane % Math.max(modelCount, 1);
          const bandY = padY + (modelBand / modelDenom) * innerH;
          const spreadX = (pt.seed - 0.5) * innerW * (0.2 + (modelBand / modelDenom) * 0.58);
          const targetX = cx + spreadX;
          x = x + (targetX - x) * tModels;
          y = y + (bandY - y) * tModels;
          color = modelBand === 0 ? signal : modelBand % 2 === 0 ? accent : muted;
        }

        if (tConverge > 0) {
          const angle = pt.seed * Math.PI * 2;
          const ringBase = isMobile ? 64 : 92;
          const r = 10 + (1 - tConverge) * ringBase + pt.clusterY * (isMobile ? 14 : 20);
          const targetX = cx + Math.cos(angle) * r;
          const targetY = cy + Math.sin(angle) * r;
          x = x + (targetX - x) * tConverge;
          y = y + (targetY - y) * tConverge;
          color = pt.seed > 0.72 ? signal : accent;
          radius = (isMobile ? 2.0 : 2.2) + tConverge * 0.7;
        }
      }

      ctx.globalAlpha = clamp01(alpha);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    }

    if (tConverge > 0.3) {
      const boxW = Math.min(w - 28, isMobile ? 226 : 264);
      const boxH = isMobile ? 70 : 78;
      ctx.globalAlpha = smoothstep(0.3, 0.9, tConverge);
      ctx.strokeStyle = isRussia ? accent : ink;
      ctx.lineWidth = 2;
      ctx.strokeRect(cx - boxW / 2, cy - boxH / 2, boxW, boxH);
      ctx.fillStyle = isRussia
        ? isDark
          ? "#0F131A"
          : "#F7F6F2"
        : isDark
          ? "#1C2126"
          : "#FAFBFC";
      ctx.fillRect(cx - boxW / 2 + 2, cy - boxH / 2 + 2, boxW - 4, boxH - 4);

      ctx.fillStyle = ink;
      ctx.font = `800 ${isMobile ? 20 : 23}px Archivo, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const displayLabel =
        samplePrice !== undefined
          ? formatMoney(samplePrice, market)
          : metrics
            ? `R² ${metrics.test_scores.R2.toFixed(4)}`
            : isRussia
              ? "ПТС RUB"
              : "STICKER";
      ctx.fillText(displayLabel, cx, cy - 7);
      ctx.fillStyle = isDark ? "#A3ADB8" : "#4B5560";
      ctx.font = "500 10px 'IBM Plex Mono', monospace";
      ctx.fillText(
        isRussia ? "ПТС EST. ADVERTISED PRICE · RUB" : "EST. ADVERTISED PRICE · USD",
        cx,
        cy + 17
      );
    }

    ctx.globalAlpha = 1;
  };

  useEffect(() => {
    let rafId: number | null = null;
    const scheduleDraw = (p: number) => {
      progressRef.current = p;
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        drawFrame(progressRef.current);
      });
    };

    const unsub = smoothProgress.on("change", scheduleDraw);
    drawFrame(progressRef.current);

    const onResize = () => scheduleDraw(progressRef.current);
    window.addEventListener("resize", onResize);
    const observer = new MutationObserver(() => scheduleDraw(progressRef.current));
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class", "data-market"],
    });

    return () => {
      unsub();
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResize);
      observer.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isMobile, insights, metrics, particles, market]);

  return (
    <section
      ref={containerRef}
      aria-label="How raw listings become an estimate"
      className="relative h-[235svh] border-y border-hairline md:h-[290svh]"
    >
      <div className="sticky top-16 flex h-[calc(100svh-4rem)] w-full items-center bg-canvas">
        <div className="mx-auto grid w-full max-w-7xl grid-cols-1 items-center gap-5 px-4 sm:px-6 md:grid-cols-12 md:gap-8 lg:px-8">
          <div className="overflow-hidden rounded-[2px] border-2 border-frame bg-subtle md:col-span-7">
            <canvas
              ref={canvasRef}
              className="block h-[34svh] w-full md:h-[58svh]"
              aria-hidden="true"
            />
            <div className="h-1 w-full bg-hairline">
              <m.div
                style={{ scaleX: smoothProgress, transformOrigin: "left" }}
                className="h-full w-full bg-accent will-change-transform"
              />
            </div>
          </div>

          <div className="relative h-[245px] sm:h-[225px] md:col-span-5 md:h-[310px]">
            {beats.map((beat, idx) => (
              <StoryBeatOverlay
                key={`${market}-${beat.index}`}
                beat={beat}
                index={idx}
                progress={smoothProgress}
                isMobile={isMobile}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export function ScrollStoryCanvas2D(props: ScrollStoryCanvas2DProps) {
  const reduced = useReducedMotion();
  if (reduced) {
    return (
      <StaticStoryFallback insights={props.insights} metrics={props.metrics} />
    );
  }
  return <ScrollStoryCanvas2DAnimated {...props} />;
}
