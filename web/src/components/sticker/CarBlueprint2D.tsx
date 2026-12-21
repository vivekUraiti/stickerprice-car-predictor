"use client";

import { useRef } from "react";
import { m, useReducedMotion, useScroll, useTransform } from "motion/react";
import {
  ARCHETYPE_SPECS,
  type CarArchetype,
  resolveCarArchetype,
} from "@/lib/carArchetype";
import type { MarketId } from "@/lib/types";

interface BlueprintPathSet {
  body: string;
  glass: string;
  crease: string;
  rearWheelX: number;
  frontWheelX: number;
  wheelY: number;
  wheelR: number;
  steerLeftX: number;
  steerRightX: number;
  steerY: number;
}

const ARCHETYPE_PATHS: Record<CarArchetype, BlueprintPathSet> = {
  sedan: {
    body: "M54 146 L54 118 Q58 102 84 96 L158 84 Q205 46 266 42 L396 42 Q448 44 494 82 L556 92 Q588 98 592 120 L592 144 Q590 152 578 152 L536 152 A42 42 0 0 0 452 152 L212 152 A42 42 0 0 0 128 152 L66 152 Q56 152 54 146 Z",
    glass: "M180 84 Q218 54 268 51 L316 51 L316 84 Z M328 51 L392 51 Q434 53 470 84 L328 84 Z",
    crease: "M90 108 L552 104",
    rearWheelX: 170,
    frontWheelX: 494,
    wheelY: 146,
    wheelR: 30,
    steerLeftX: 422,
    steerRightX: 256,
    steerY: 74,
  },
  hatchback: {
    body: "M82 146 L82 106 Q86 58 134 46 L362 46 Q418 48 468 84 L544 96 Q572 102 576 122 L576 144 Q574 152 560 152 L522 152 A40 40 0 0 0 442 152 L222 152 A40 40 0 0 0 142 152 L96 152 Q84 152 82 146 Z",
    glass: "M142 84 Q154 56 188 54 L298 54 L298 84 Z M310 54 L364 54 Q408 56 446 84 L310 84 Z",
    crease: "M102 108 L538 106",
    rearWheelX: 182,
    frontWheelX: 482,
    wheelY: 146,
    wheelR: 29,
    steerLeftX: 404,
    steerRightX: 242,
    steerY: 74,
  },
  crossover: {
    body: "M64 142 L64 98 Q70 52 118 40 L382 40 Q434 42 482 80 L556 90 Q584 96 588 118 L588 140 Q586 148 572 148 L534 148 A44 44 0 0 0 446 148 L216 148 A44 44 0 0 0 128 148 L78 148 Q66 148 64 142 Z",
    glass: "M128 80 Q144 50 182 48 L302 48 L302 80 Z M314 48 L382 48 Q426 50 462 80 L314 80 Z",
    crease: "M84 102 L548 99",
    rearWheelX: 172,
    frontWheelX: 490,
    wheelY: 144,
    wheelR: 32,
    steerLeftX: 416,
    steerRightX: 244,
    steerY: 70,
  },
  suv: {
    body: "M54 140 L54 78 Q56 36 92 34 L394 34 Q436 36 476 76 L566 86 Q592 90 594 114 L594 138 Q592 146 578 146 L540 146 A46 46 0 0 0 448 146 L214 146 A46 46 0 0 0 122 146 L68 146 Q56 146 54 140 Z",
    glass: "M96 76 L96 44 L236 44 L236 76 Z M248 44 L340 44 L340 76 L248 76 Z M352 44 L396 44 Q428 46 458 76 L352 76 Z",
    crease: "M72 96 L560 94",
    rearWheelX: 168,
    frontWheelX: 494,
    wheelY: 142,
    wheelR: 34,
    steerLeftX: 416,
    steerRightX: 268,
    steerY: 66,
  },
  truck: {
    body: "M42 140 L42 92 L246 92 L246 40 L398 40 Q438 42 476 80 L574 88 Q596 92 598 114 L598 138 Q596 146 582 146 L542 146 A46 46 0 0 0 450 146 L208 146 A46 46 0 0 0 116 146 L56 146 Q44 146 42 140 Z",
    glass: "M264 80 L264 49 L332 49 L332 80 Z M344 49 L398 49 Q428 52 456 80 L344 80 Z",
    crease: "M56 104 L568 100",
    rearWheelX: 162,
    frontWheelX: 496,
    wheelY: 142,
    wheelR: 34,
    steerLeftX: 418,
    steerRightX: 298,
    steerY: 70,
  },
  coupe: {
    body: "M58 148 L58 122 Q64 104 96 98 L178 88 Q238 50 302 48 L384 48 Q442 52 496 88 L564 98 Q592 104 594 126 L594 146 Q592 152 578 152 L534 152 A41 41 0 0 0 452 152 L212 152 A41 41 0 0 0 130 152 L72 152 Q60 152 58 148 Z",
    glass: "M206 88 Q252 58 304 56 L382 56 Q430 60 472 88 Z",
    crease: "M92 112 L556 108",
    rearWheelX: 171,
    frontWheelX: 493,
    wheelY: 146,
    wheelR: 30,
    steerLeftX: 422,
    steerRightX: 278,
    steerY: 78,
  },
  minivan: {
    body: "M54 144 L54 72 Q58 38 96 36 L402 36 Q456 38 518 82 L572 94 Q590 100 592 120 L592 142 Q590 150 576 150 L536 150 A41 41 0 0 0 454 150 L208 150 A41 41 0 0 0 126 150 L68 150 Q56 150 54 144 Z",
    glass: "M92 78 L92 46 L232 46 L232 78 Z M244 46 L362 46 L362 78 L244 78 Z M374 46 L406 46 Q450 48 498 80 L374 78 Z",
    crease: "M74 102 L560 100",
    rearWheelX: 167,
    frontWheelX: 495,
    wheelY: 146,
    wheelR: 29,
    steerLeftX: 438,
    steerRightX: 282,
    steerY: 68,
  },
  wagon: {
    body: "M50 146 L50 96 Q56 50 102 44 L394 44 Q446 46 492 82 L558 92 Q588 98 592 120 L592 144 Q590 152 578 152 L536 152 A42 42 0 0 0 452 152 L212 152 A42 42 0 0 0 128 152 L64 152 Q52 152 50 146 Z",
    glass: "M108 82 Q118 54 146 52 L286 52 L286 82 Z M298 52 L392 52 Q434 54 470 82 L298 82 Z",
    crease: "M74 106 L554 103",
    rearWheelX: 170,
    frontWheelX: 494,
    wheelY: 146,
    wheelR: 30,
    steerLeftX: 422,
    steerRightX: 256,
    steerY: 73,
  },
};

interface CarBlueprint2DProps {
  make?: string | null;
  model?: string | null;
  bodyType?: string | null;
  year?: number | null;
  drive?: string | null;
  steering?: string | null;
  needsRepair?: boolean;
  market?: MarketId;
  className?: string;
}

export function CarBlueprint2D({
  make,
  model,
  bodyType,
  year,
  drive,
  steering,
  needsRepair = false,
  market = "us",
  className = "",
}: CarBlueprint2DProps) {
  const reduced = useReducedMotion();
  const wrapRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: wrapRef,
    offset: ["start end", "end start"],
  });
  const parallaxX = useTransform(scrollYProgress, [0, 1], [-7, 10]);

  const archetype = resolveCarArchetype(make ?? "", model ?? "", bodyType ?? "", true);
  const spec = ARCHETYPE_SPECS[archetype];
  const paths = ARCHETYPE_PATHS[archetype];

  const dLower = (drive ?? "").toLowerCase();
  const rearDriven =
    dLower.includes("4wd") ||
    dLower.includes("awd") ||
    dLower.includes("rwd") ||
    dLower.includes("задний");
  const frontDriven =
    !dLower ||
    dLower.includes("4wd") ||
    dLower.includes("awd") ||
    dLower.includes("fwd") ||
    dLower.includes("front") ||
    dLower.includes("передний");

  const isRightHand = (steering ?? "").toLowerCase().startsWith("прав");
  const steerX = isRightHand ? paths.steerRightX : paths.steerLeftX;

  const caption =
    market === "ru"
      ? `ПТС BLUEPRINT · ${spec.shortLabel} · WB ${spec.wheelbase.toFixed(2)}m · ${
          isRightHand ? "RHD (ПРАВЫЙ РУЛЬ)" : "LHD (ЛЕВЫЙ РУЛЬ)"
        }`
      : `CAR_YEAR 2026 · ${spec.shortLabel} · WB ${spec.wheelbase.toFixed(2)}m · MONRONEY SPEC`;

  return (
    <div
      ref={wrapRef}
      className={`press-grid-bg relative overflow-hidden rounded-[2px] border border-hairline bg-subtle/45 px-3 py-4 ${className}`}
    >
      {/* Technical corner registration ticks */}
      <span
        aria-hidden="true"
        className="font-mono-spec pointer-events-none absolute left-2.5 top-2 text-[10px] leading-none text-ink-muted"
      >
        + {year || (market === "ru" ? "2025" : "2026")}
      </span>
      <span
        aria-hidden="true"
        className="font-mono-spec pointer-events-none absolute right-2.5 top-2 text-[10px] leading-none text-accent-text"
      >
        {spec.shortLabel} +
      </span>

      {needsRepair && (
        <span className="font-mono-spec absolute right-2.5 bottom-2 z-10 rounded-[2px] border border-danger bg-danger/10 px-1.5 py-0.5 text-[9px] font-bold uppercase text-danger">
          REPAIR FLAG · РЕМОНТ
        </span>
      )}

      <m.div style={reduced ? undefined : { x: parallaxX }} className="will-change-transform">
        <svg
          key={`${archetype}-${market}`}
          viewBox="0 0 640 212"
          fill="none"
          role="img"
          aria-label={`2D technical blueprint of ${year ?? ""} ${make ?? ""} ${model ?? ""} (${spec.shortLabel})`}
          className="h-auto w-full text-ink"
        >
          {/* Wheelbase caliper dimension line */}
          <m.g
            stroke="currentColor"
            strokeOpacity="0.34"
            strokeWidth="1"
            initial={reduced ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.45, delay: 0.35 }}
          >
            <line
              x1={paths.rearWheelX}
              y1="186"
              x2={paths.frontWheelX}
              y2="186"
              strokeDasharray="3 3"
            />
            <line x1={paths.rearWheelX} y1="181" x2={paths.rearWheelX} y2="191" />
            <line x1={paths.frontWheelX} y1="181" x2={paths.frontWheelX} y2="191" />
          </m.g>
          <text
            x={(paths.rearWheelX + paths.frontWheelX) / 2}
            y="201"
            textAnchor="middle"
            fill="currentColor"
            fillOpacity="0.62"
            fontSize="9.5"
            fontFamily="var(--font-ibm-mono), monospace"
            letterSpacing="0.11em"
          >
            {caption}
          </text>

          {/* Ground datum rule */}
          <m.line
            x1="16"
            y1="172"
            x2="624"
            y2="172"
            stroke="currentColor"
            strokeOpacity="0.26"
            strokeWidth="1.4"
            initial={reduced ? false : { pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          />

          {/* Main silhouette */}
          <m.path
            d={paths.body}
            stroke="currentColor"
            strokeWidth="2.35"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={reduced ? false : { pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
          />

          {/* Cabin greenhouse */}
          <m.path
            d={paths.glass}
            stroke="currentColor"
            strokeWidth="1.5"
            strokeOpacity="0.68"
            initial={reduced ? false : { pathLength: 0, opacity: 0 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: 0.68, delay: 0.14, ease: [0.22, 1, 0.36, 1] }}
          />

          {/* Steering column indicator inside cabin */}
          <m.g
            initial={reduced ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.35, delay: 0.45 }}
          >
            <line
              x1={steerX + 10}
              y1={paths.steerY + 8}
              x2={steerX}
              y2={paths.steerY - 2}
              stroke="var(--accent-primary)"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <circle
              cx={steerX - 2}
              cy={paths.steerY - 4}
              r="5"
              stroke="var(--accent-signal)"
              strokeWidth="2"
            />
          </m.g>

          {/* Accent shoulder line */}
          <m.path
            d={paths.crease}
            stroke={needsRepair ? "var(--status-danger)" : "var(--accent-primary)"}
            strokeWidth="2"
            strokeDasharray={needsRepair ? "6 4" : undefined}
            strokeLinecap="round"
            initial={reduced ? false : { pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.6, delay: 0.24, ease: [0.22, 1, 0.36, 1] }}
          />

          {/* Rear wheel */}
          <g transform={`translate(${paths.rearWheelX}, ${paths.wheelY})`}>
            <circle
              r={paths.wheelR}
              stroke="currentColor"
              strokeWidth="2.4"
              fill="var(--bg-canvas)"
            />
            <circle
              r={paths.wheelR * 0.54}
              stroke={rearDriven ? "var(--accent-primary)" : "currentColor"}
              strokeWidth={rearDriven ? "2" : "1.4"}
              strokeOpacity={rearDriven ? "0.95" : "0.55"}
            />
            <circle
              r="4.5"
              fill={rearDriven ? "var(--accent-signal)" : "var(--accent-primary)"}
            />
          </g>

          {/* Front wheel */}
          <g transform={`translate(${paths.frontWheelX}, ${paths.wheelY})`}>
            <circle
              r={paths.wheelR}
              stroke="currentColor"
              strokeWidth="2.4"
              fill="var(--bg-canvas)"
            />
            <circle
              r={paths.wheelR * 0.54}
              stroke={frontDriven ? "var(--accent-primary)" : "currentColor"}
              strokeWidth={frontDriven ? "2" : "1.4"}
              strokeOpacity={frontDriven ? "0.95" : "0.55"}
            />
            <circle
              r="4.5"
              fill={frontDriven ? "var(--accent-signal)" : "var(--accent-primary)"}
            />
          </g>
        </svg>
      </m.div>
    </div>
  );
}
