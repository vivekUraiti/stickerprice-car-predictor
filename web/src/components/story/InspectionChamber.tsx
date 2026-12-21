"use client";

import { useEffect, useMemo, useRef } from "react";
import { m } from "motion/react";
import { formatMoney, formatNumber } from "@/lib/format";
import type { MarketId } from "@/lib/types";
import type { StoryModelData } from "./storyData";

interface InspectionChamberProps {
  stageFloat: number;
  activeStage: number;
  data: StoryModelData;
  market: MarketId;
  reducedMotion?: boolean;
  compact?: boolean;
  isVisible?: boolean;
}

interface Packet {
  laneY: number; // 0..1
  xPhase: number; // 0..1
  speed: number;
  length: number;
  keepRank: number; // 0..1
  seed: number;
  silhouetteX: number; // normalized 0..1 in chamber
  silhouetteY: number; // normalized 0..1 in chamber
  dropOffset: number;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(a: number, b: number, x: number): number {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}

function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Sample normalized points (0..1, 0..1) along a clean sedan side-profile silhouette
 * so Stage 02 surviving telemetry packets crystallize into a crisp car outline.
 */
function buildSedanSilhouettePoints(count: number, seed: number): Array<[number, number]> {
  const rng = seededRandom(seed);
  const segs: Array<[number, number, number, number]> = [
    // Lower front bumper -> hood -> windshield -> roof -> rear glass -> trunk -> rear bumper
    [0.86, 0.56, 0.86, 0.46],
    [0.86, 0.46, 0.82, 0.40],
    [0.82, 0.40, 0.70, 0.37],
    [0.70, 0.37, 0.58, 0.25],
    [0.58, 0.25, 0.38, 0.25],
    [0.38, 0.25, 0.27, 0.38],
    [0.27, 0.38, 0.16, 0.41],
    [0.16, 0.41, 0.14, 0.49],
    [0.14, 0.49, 0.14, 0.56],
    // Underbody chassis between wheels
    [0.14, 0.56, 0.22, 0.56],
    [0.36, 0.56, 0.64, 0.56],
    [0.78, 0.56, 0.86, 0.56],
    // Shoulder crease line
    [0.18, 0.44, 0.80, 0.42],
    // Cabin glass horizontal & B-pillar
    [0.31, 0.37, 0.66, 0.37],
    [0.48, 0.26, 0.48, 0.37],
  ];

  const pts: Array<[number, number]> = [];
  for (let i = 0; i < count; i++) {
    const r = rng();
    if (r < 0.24) {
      // Rear or front wheel circles
      const isRear = r < 0.12;
      const cx = isRear ? 0.29 : 0.71;
      const cy = 0.56;
      const radius = rng() < 0.35 ? 0.036 : 0.064;
      const angle = rng() * Math.PI * 2;
      pts.push([cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius * 1.38]);
    } else {
      const seg = segs[Math.floor(rng() * segs.length)];
      const t = rng();
      const jitterX = (rng() - 0.5) * 0.006;
      const jitterY = (rng() - 0.5) * 0.008;
      pts.push([
        seg[0] + (seg[2] - seg[0]) * t + jitterX,
        seg[1] + (seg[3] - seg[1]) * t + jitterY,
      ]);
    }
  }
  return pts;
}

function CornerCrosshairs({ stroke }: { stroke: string }) {
  return (
    <>
      {/* Top-left */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute left-2 top-2 h-3.5 w-3.5 border-l border-t"
        style={{ borderColor: stroke }}
      />
      {/* Top-right */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute right-2 top-2 h-3.5 w-3.5 border-r border-t"
        style={{ borderColor: stroke }}
      />
      {/* Bottom-left */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-2 left-2 h-3.5 w-3.5 border-b border-l"
        style={{ borderColor: stroke }}
      />
      {/* Bottom-right */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-2 right-2 h-3.5 w-3.5 border-b border-r"
        style={{ borderColor: stroke }}
      />
    </>
  );
}

/**
 * Stages 01 & 02: Lightweight 2D Canvas for horizontal telemetry stream (01)
 * and vertical laser quality gate -> sedan silhouette crystallization (02).
 */
function TelemetryStreamCanvas({
  stageFloat,
  activeStage,
  keptFraction,
  keptPctLabel,
  removedLabel,
  isRussia,
  reducedMotion,
  compact,
  isVisible,
}: {
  stageFloat: number;
  activeStage: number;
  keptFraction: number;
  keptPctLabel: string;
  removedLabel: string;
  isRussia: boolean;
  reducedMotion: boolean;
  compact: boolean;
  isVisible: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef(stageFloat);
  const keptRef = useRef(keptFraction);
  const visibleRef = useRef(isVisible);
  const activeStageRef = useRef(activeStage);

  stageRef.current = stageFloat;
  keptRef.current = keptFraction;
  visibleRef.current = isVisible;
  activeStageRef.current = activeStage;

  const packets = useMemo<Packet[]>(() => {
    const count = compact ? 150 : 280;
    const rng = seededRandom(isRussia ? 8842 : 4219);
    const silPts = buildSedanSilhouettePoints(count, isRussia ? 771 : 319);
    const list: Packet[] = [];
    for (let i = 0; i < count; i++) {
      const keepRank = i / count;
      list.push({
        laneY: 0.17 + rng() * 0.62,
        xPhase: rng(),
        speed: 0.085 + rng() * 0.16,
        length: 14 + rng() * 34,
        keepRank,
        seed: rng(),
        silhouetteX: silPts[i][0],
        silhouetteY: silPts[i][1],
        dropOffset: 0.06 + rng() * 0.16,
      });
    }
    return list;
  }, [compact, isRussia]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const accent = isRussia ? "#60A5FA" : "#34B896";
    const accentCore = isRussia ? "#1D4ED8" : "#00664F";
    const signal = isRussia ? "#D97706" : "#F5C518";
    const danger = "#E04A38";
    const silver = "#CBD5E1";

    let rafId: number | null = null;
    let time = 0;
    let lastTs = performance.now();

    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      if (!reducedMotion) time += dt;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(rect.width, 260);
      const h = Math.max(rect.height, 200);
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      const sFloat = stageRef.current;
      // filterBlend: 0 in stage 01, 1 in stage 02
      const filterBlend = smoothstep(0.18, 0.86, sFloat);
      // laserX sweeps across chamber during Stage 02
      const laserNorm = compact
        ? filterBlend > 0.5
          ? reducedMotion
            ? 0.84
            : 0.25 + ((Math.sin(time * 0.75 - 1.1) * 0.5 + 0.5) * 0.72)
          : -0.2
        : 0.08 + smoothstep(0.22, 1.15, sFloat) * 0.86;
      const laserX = w * laserNorm;
      const keptFrac = keptRef.current;

      // Subtle oscilloscope baseline waves (dominant in Stage 01, fades smoothly in Stage 02)
      const waveAlpha = (1 - filterBlend * 0.72) * 0.34;
      if (waveAlpha > 0.02) {
        const waveConfigs = [
          { yBase: 0.34, amp: h * 0.045, freq: 0.018, speed: 1.5, color: silver },
          { yBase: 0.5, amp: h * 0.06, freq: 0.013, speed: 2.1, color: accent },
          { yBase: 0.66, amp: h * 0.032, freq: 0.024, speed: 1.1, color: signal },
        ];
        for (const wc of waveConfigs) {
          ctx.beginPath();
          ctx.strokeStyle = wc.color;
          ctx.globalAlpha = wc.color === signal ? waveAlpha * 0.55 : waveAlpha;
          ctx.lineWidth = wc.color === accent ? 1.5 : 1;
          for (let x = 0; x <= w; x += 8) {
            const env = Math.sin((x / w) * Math.PI);
            const y =
              h * wc.yBase +
              Math.sin(x * wc.freq - time * wc.speed) * wc.amp * env +
              Math.cos(x * wc.freq * 2.1 + time * wc.speed * 0.6) * (wc.amp * 0.25);
            if (x === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
      }

      // Dashed FILTERED OUT floor line during Stage 02
      const floorY = h * 0.77;
      if (filterBlend > 0.1) {
        ctx.save();
        ctx.globalAlpha = filterBlend * 0.72;
        ctx.strokeStyle = danger;
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(w * 0.06, floorY);
        ctx.lineTo(w * 0.94, floorY);
        ctx.stroke();
        ctx.restore();

        ctx.save();
        ctx.globalAlpha = filterBlend * 0.85;
        ctx.fillStyle = danger;
        ctx.font = "600 9.5px 'IBM Plex Mono', monospace";
        ctx.textAlign = "left";
        ctx.fillText(`FILTERED OUT · ${removedLabel}`, w * 0.06, floorY + 13);
        ctx.restore();
      }

      // Faint silhouette guide arc appearing behind the laser in Stage 02
      if (filterBlend > 0.25) {
        ctx.save();
        ctx.globalAlpha = (filterBlend - 0.25) * 0.26;
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.rect(w * 0.12, h * 0.21, w * 0.76, h * 0.45);
        ctx.stroke();
        ctx.restore();
      }

      // Render telemetry packets
      for (let i = 0; i < packets.length; i++) {
        const p = packets[i];
        const isClean = p.keepRank <= keptFrac;

        // Horizontal streaming position in Stage 01
        const streamX = ((p.xPhase + time * p.speed) % 1.18 - 0.09) * w;
        const streamY = p.laneY * h;

        if (filterBlend < 0.04) {
          // Pure Stage 01: horizontal telemetry streaks
          const pulse = isClean ? 1 : 0.48 + 0.52 * Math.sin(time * 4.2 + p.seed * 12);
          ctx.globalAlpha = (isClean ? 0.35 + p.seed * 0.48 : 0.78 * pulse);
          ctx.strokeStyle = isClean ? (p.seed > 0.72 ? accent : silver) : danger;
          ctx.lineWidth = isClean ? (p.seed > 0.85 ? 2 : 1.25) : 2.1;
          ctx.beginPath();
          ctx.moveTo(streamX, streamY);
          ctx.lineTo(streamX + p.length * (isClean ? 1 : 0.52), streamY);
          ctx.stroke();

          if (!isClean || p.seed > 0.82) {
            ctx.fillStyle = isClean ? (p.seed > 0.9 ? signal : accent) : danger;
            ctx.beginPath();
            ctx.arc(
              streamX + p.length * (isClean ? 1 : 0.52),
              streamY,
              isClean ? 1.8 : 2.4,
              0,
              Math.PI * 2
            );
            ctx.fill();
          }
          continue;
        }

        // Stage 02 blend: packets react to the sweeping laser gate
        const targetX = p.silhouetteX * w;
        const targetY = p.silhouetteY * h;
        const gatePass = smoothstep(laserNorm - 0.08, laserNorm + 0.04, targetX / w);
        const passed = 1 - gatePass; // 1 when behind laser (scanned)
        const activePass = compact ? Math.max(0.76, passed) : passed;

        if (!isClean) {
          // Rejected rows peel downward and fade below the floor line
          const drop = activePass * filterBlend;
          const x = streamX * (1 - filterBlend) + targetX * filterBlend;
          const y = streamY * (1 - drop) + (floorY + p.dropOffset * h) * drop;
          const alpha = (1 - drop * 0.86) * (0.45 + 0.4 * Math.sin(time * 4 + p.seed * 9));
          if (alpha <= 0.04) continue;
          ctx.globalAlpha = clamp01(alpha);
          ctx.fillStyle = danger;
          ctx.beginPath();
          ctx.arc(x, y, 2.1, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Clean packets crystallize along the sedan vector silhouette
          const lock = filterBlend * (compact ? Math.max(0.88, passed) : activePass);
          const x = streamX * (1 - lock) + targetX * lock;
          const y = streamY * (1 - lock) + targetY * lock;
          const streakLen = p.length * (1 - lock);

          ctx.globalAlpha = 0.35 + lock * 0.6;
          if (streakLen > 2.5) {
            ctx.strokeStyle = p.seed > 0.7 ? accent : silver;
            ctx.lineWidth = 1.25;
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(x + streakLen, y);
            ctx.stroke();
          } else {
            ctx.fillStyle =
              p.seed > 0.82 ? signal : p.seed > 0.4 ? accent : silver;
            ctx.beginPath();
            ctx.arc(x, y, p.seed > 0.82 ? 2.4 : 1.9, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // Vertical laser scanning beam in Stage 02
      if (filterBlend > 0.08 && laserX > -12 && laserX < w + 12) {
        const beamGrad = ctx.createLinearGradient(laserX - 28, 0, laserX + 8, 0);
        beamGrad.addColorStop(0, "rgba(0,0,0,0)");
        beamGrad.addColorStop(0.75, isRussia ? "rgba(96,165,250,0.28)" : "rgba(52,184,150,0.28)");
        beamGrad.addColorStop(1, "rgba(0,0,0,0)");
        ctx.globalAlpha = filterBlend;
        ctx.fillStyle = beamGrad;
        ctx.fillRect(laserX - 28, h * 0.14, 36, h * 0.66);

        ctx.strokeStyle = isRussia ? "#93C5FD" : "#6EE7B7";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(laserX, h * 0.14);
        ctx.lineTo(laserX, h * 0.8);
        ctx.stroke();

        // Crisp beam emitter cap
        ctx.fillStyle = signal;
        ctx.fillRect(laserX - 4, h * 0.14 - 2, 8, 3);
      }

      // Stage 02 Retention badge inside canvas
      if (filterBlend > 0.45) {
        const badgeAlpha = smoothstep(0.45, 0.85, filterBlend);
        ctx.save();
        ctx.globalAlpha = badgeAlpha;
        const bx = w * 0.94 - 118;
        const by = floorY + 2;
        ctx.fillStyle = accentCore;
        ctx.fillRect(bx, by, 118, 20);
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1;
        ctx.strokeRect(bx, by, 118, 20);
        ctx.fillStyle = "#F8FAFC";
        ctx.font = "700 10px 'IBM Plex Mono', monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(`${keptPctLabel} KEPT`, bx + 59, by + 10.5);
        ctx.restore();
      }

      ctx.globalAlpha = 1;

      if (!reducedMotion && visibleRef.current && activeStageRef.current <= 1) {
        rafId = window.requestAnimationFrame(draw);
      }
    };

    if (isVisible && activeStage <= 1) {
      rafId = window.requestAnimationFrame(draw);
    }

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [activeStage, compact, isRussia, isVisible, keptPctLabel, packets, reducedMotion, removedLabel]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="h-full w-full block"
    />
  );
}

/**
 * Stage 03: Architectural 2D SVG vehicle wireframe cutaway with animated
 * pathLength callout leader lines and sequentially pulsing feature zone nodes.
 */
function BlueprintXRayScene({
  data,
  stageFloat,
  reducedMotion,
  active,
}: {
  data: StoryModelData;
  stageFloat: number;
  reducedMotion: boolean;
  active: boolean;
}) {
  const accent = data.isRussia ? "#60A5FA" : "#34B896";
  const accentFill = data.isRussia ? "rgba(29,78,216,0.22)" : "rgba(0,102,79,0.24)";
  const signal = data.isRussia ? "#D97706" : "#F5C518";
  const wire = "rgba(226,232,240,0.88)";
  const dim = "rgba(148,163,184,0.45)";

  // Sequential illumination index across the 3 feature zones
  const subProgress = clamp01(stageFloat - 1.55);
  const litZoneIndex = subProgress < 0.33 ? 0 : subProgress < 0.66 ? 1 : 2;

  return (
    <div className="flex h-full w-full items-center justify-center px-3 py-8 sm:px-5">
      <svg
        viewBox="0 0 640 310"
        fill="none"
        role="img"
        aria-label={`${data.isRussia ? "Russia" : "USA"} blueprint vehicle cutaway with ${data.featureCount} feature zones`}
        className="h-full max-h-[340px] w-full"
      >
        <defs>
          <pattern
            id={`engine-hatch-${data.market}`}
            width="8"
            height="8"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <line x1="0" y1="0" x2="0" y2="8" stroke={accent} strokeWidth="1" strokeOpacity="0.45" />
          </pattern>
        </defs>

        {/* Horizontal chassis datum axis */}
        <line x1="24" y1="205" x2="616" y2="205" stroke={dim} strokeWidth="1" strokeDasharray="4 4" />
        <line x1="320" y1="86" x2="320" y2="236" stroke={dim} strokeWidth="1" strokeDasharray="2 5" />

        {/* Engine bay cutaway hatching */}
        <m.path
          d="M426 146 L520 148 Q536 152 540 172 L540 194 L426 194 Z"
          fill={`url(#engine-hatch-${data.market})`}
          stroke={accent}
          strokeWidth="1.2"
          strokeOpacity="0.65"
          initial={reducedMotion ? false : { opacity: 0 }}
          animate={{ opacity: active ? 1 : 0 }}
          transition={{ duration: 0.45, delay: 0.15 }}
        />

        {/* Ground plane */}
        <line x1="48" y1="238" x2="592" y2="238" stroke={dim} strokeWidth="1.2" />

        {/* Sedan wireframe silhouette */}
        <m.path
          d="M84 206 L84 176 Q88 158 114 152 L190 140 Q238 100 300 96 L422 96 Q474 98 514 138 L560 148 Q584 154 586 176 L586 202 Q584 210 570 210 L530 210 A42 42 0 0 0 446 210 L234 210 A42 42 0 0 0 150 210 L98 210 Q86 210 84 206 Z"
          stroke={wire}
          strokeWidth="2.1"
          strokeLinejoin="round"
          strokeLinecap="round"
          initial={reducedMotion ? false : { pathLength: 0 }}
          animate={{ pathLength: active ? 1 : 0 }}
          transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
        />

        {/* Cabin greenhouse glass */}
        <m.path
          d="M210 140 Q248 108 302 105 L350 105 L350 140 Z M362 105 L418 105 Q460 108 492 140 L362 140 Z"
          fill={accentFill}
          stroke={accent}
          strokeWidth="1.3"
          initial={reducedMotion ? false : { pathLength: 0, opacity: 0 }}
          animate={{ pathLength: active ? 1 : 0, opacity: active ? 1 : 0 }}
          transition={{ duration: 0.65, delay: 0.16, ease: [0.22, 1, 0.36, 1] }}
        />

        {/* Chassis shoulder line */}
        <m.line
          x1="108"
          y1="168"
          x2="554"
          y2="164"
          stroke={signal}
          strokeWidth="1.3"
          strokeOpacity="0.85"
          initial={reducedMotion ? false : { pathLength: 0 }}
          animate={{ pathLength: active ? 1 : 0 }}
          transition={{ duration: 0.6, delay: 0.2 }}
        />

        {/* Rear & Front wheels with rotating spoke ticks */}
        {[192, 488].map((cx) => (
          <g key={cx} transform={`translate(${cx}, 204)`}>
            <circle r="33" stroke={wire} strokeWidth="2.2" fill={data.isRussia ? "#0E131E" : "#11161B"} />
            <circle r="20" stroke={accent} strokeWidth="1.3" strokeOpacity="0.85" />
            <m.g
              animate={reducedMotion || !active ? undefined : { rotate: 360 }}
              transition={{ duration: 18, repeat: Infinity, ease: "linear" }}
            >
              {[0, 60, 120, 180, 240, 300].map((deg) => (
                <line
                  key={deg}
                  x1="0"
                  y1="-7"
                  x2="0"
                  y2="-19"
                  stroke={wire}
                  strokeWidth="1.3"
                  strokeOpacity="0.72"
                  transform={`rotate(${deg})`}
                />
              ))}
            </m.g>
            <circle r="4.5" fill={signal} />
          </g>
        ))}

        {/* Feature zone callout leader lines & labels */}
        {data.featureZones.map((zone, idx) => {
          const isLit = idx === litZoneIndex;
          const strokeCol = isLit ? signal : accent;
          // Group features into compact lines so no label ever overflows its plaque
          const lines: string[] = [];
          for (const feat of zone.features) {
            const last = lines[lines.length - 1];
            if (!last || (last.length + feat.length + 3 > 24)) {
              lines.push(feat);
            } else {
              lines[lines.length - 1] = `${last} · ${feat}`;
            }
          }
          const boxW = zone.align === "right" ? 204 : 212;
          const boxX = zone.align === "right" ? 412 : 24;
          const boxH = 26 + lines.length * 13;
          const boxY = Math.max(8, Math.min(310 - boxH - 8, zone.calloutY - Math.round(boxH / 2)));
          const lineStartX = zone.align === "right" ? boxX : boxX + boxW;
          const lineStartY = boxY + Math.round(boxH / 2);
          const elbowX = zone.align === "right" ? zone.anchorX - 18 : zone.anchorX - 36;

          return (
            <g key={zone.id}>
              {/* Leader line */}
              <m.polyline
                points={`${lineStartX},${lineStartY} ${elbowX},${lineStartY} ${zone.anchorX},${zone.anchorY}`}
                stroke={strokeCol}
                strokeWidth={isLit ? 1.7 : 1.15}
                strokeOpacity={isLit ? 0.95 : 0.65}
                fill="none"
                initial={reducedMotion ? false : { pathLength: 0 }}
                animate={{ pathLength: active ? 1 : 0 }}
                transition={{ duration: 0.55, delay: 0.18 + idx * 0.1 }}
              />

              {/* Pulsing target node (GPU scale transform avoids SVG r attribute errors) */}
              <circle
                cx={zone.anchorX}
                cy={zone.anchorY}
                r={isLit ? 5.5 : 4}
                fill={strokeCol}
              />
              {!reducedMotion && isLit && (
                <m.circle
                  cx={zone.anchorX}
                  cy={zone.anchorY}
                  r="6"
                  stroke={strokeCol}
                  strokeWidth="1.4"
                  fill="none"
                  style={{ transformOrigin: `${zone.anchorX}px ${zone.anchorY}px` }}
                  animate={{ scale: [1, 2.4], opacity: [0.9, 0] }}
                  transition={{ duration: 1.5, repeat: Infinity, ease: "easeOut" }}
                />
              )}

              {/* Callout plaque */}
              <m.g
                initial={reducedMotion ? false : { opacity: 0 }}
                animate={{ opacity: active ? 1 : 0 }}
                transition={{ duration: 0.4, delay: 0.25 + idx * 0.1 }}
              >
                <rect
                  x={boxX}
                  y={boxY}
                  width={boxW}
                  height={boxH}
                  rx="2"
                  fill={data.isRussia ? "rgba(14,19,30,0.94)" : "rgba(17,22,27,0.94)"}
                  stroke={isLit ? signal : "rgba(148,163,184,0.35)"}
                  strokeWidth={isLit ? 1.3 : 1}
                />
                <text
                  x={boxX + 10}
                  y={boxY + 15}
                  fill={isLit ? signal : accent}
                  fontSize="9.5"
                  fontWeight="700"
                  fontFamily="var(--font-ibm-mono), monospace"
                  letterSpacing="0.08em"
                >
                  {zone.label}
                </text>
                {lines.map((line, lineIdx) => (
                  <text
                    key={`${zone.id}-l${lineIdx}`}
                    x={boxX + 10}
                    y={boxY + 30 + lineIdx * 13}
                    fill={lineIdx === 0 ? "#E2E8F0" : "#94A3B8"}
                    fontSize="8.8"
                    fontFamily="var(--font-ibm-mono), monospace"
                  >
                    {line}
                  </text>
                ))}
              </m.g>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

/**
 * Stage 04: Horizontal Automotive Dyno / Accuracy Gauge rendered in tabular monospace.
 */
function DynoTelemetryScene({
  data,
  reducedMotion,
  active,
  compact = false,
}: {
  data: StoryModelData;
  reducedMotion: boolean;
  active: boolean;
  compact?: boolean;
}) {
  const accent = data.isRussia ? "#60A5FA" : "#34B896";
  const accentBg = data.isRussia ? "#1D4ED8" : "#00664F";
  const signal = data.isRussia ? "#D97706" : "#F5C518";

  if (data.isRussia) {
    const ru = data.ruDyno;
    const gauges = [
      {
        label: "FULL HELD-OUT TEST",
        sub: `${ru.fullTestRows !== null ? formatNumber(ru.fullTestRows) : "1,763,582"} rows · 15% untouched split`,
        r2: ru.fullTestR2,
        extra: `MdAPE ${ru.fullTestMdape !== null ? `${ru.fullTestMdape.toFixed(2)}%` : "—"} · MAE ${ru.fullTestMae !== null ? formatMoney(ru.fullTestMae, "ru") : "—"}`,
        isPrimary: true,
      },
      {
        label: "2025 MARKET SLICE",
        sub: `${ru.slice2025Rows !== null ? formatNumber(ru.slice2025Rows) : "94,075"} rows · newest advert year`,
        r2: ru.slice2025R2,
        extra: `MdAPE ${ru.slice2025Mdape !== null ? `${ru.slice2025Mdape.toFixed(2)}%` : "—"} · MAE ${ru.slice2025Mae !== null ? formatMoney(ru.slice2025Mae, "ru") : "—"}`,
        isPrimary: false,
      },
    ];

    return (
      <div
        className={`flex h-full w-full flex-col justify-center ${
          compact ? "gap-2.5 px-3.5 py-4" : "gap-4 px-5 py-10 sm:px-8"
        }`}
      >
        <div className="flex items-center justify-between gap-2 font-mono-spec text-[9.5px] uppercase tracking-[0.1em] text-slate-400 sm:text-[10px] sm:tracking-[0.12em]">
          <span className="truncate">RUSSIA DYNO · HELD-OUT VERIFICATION</span>
          <span className="shrink-0 whitespace-nowrap" style={{ color: signal }}>
            TARGET R² 0.90
          </span>
        </div>

        <div className={compact ? "space-y-2.5" : "space-y-3.5"}>
          {gauges.map((g, idx) => {
            const pct = g.r2 !== null ? Math.max(0, Math.min(1, g.r2)) : 0;
            return (
              <div
                key={g.label}
                className={`relative rounded-[2px] border ${
                  compact ? "px-3 py-2" : "px-3.5 py-3"
                }`}
                style={{
                  borderColor: g.isPrimary ? accent : "rgba(148,163,184,0.28)",
                  backgroundColor: g.isPrimary
                    ? "rgba(29,78,216,0.12)"
                    : "rgba(15,23,42,0.45)",
                }}
              >
                {/* Lock-on corner reticles on primary winner card */}
                {g.isPrimary && (
                  <>
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute -left-px -top-px h-2.5 w-2.5 border-l-2 border-t-2"
                      style={{ borderColor: signal }}
                    />
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute -right-px -top-px h-2.5 w-2.5 border-r-2 border-t-2"
                      style={{ borderColor: signal }}
                    />
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute -bottom-px -left-px h-2.5 w-2.5 border-b-2 border-l-2"
                      style={{ borderColor: signal }}
                    />
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute -bottom-px -right-px h-2.5 w-2.5 border-b-2 border-r-2"
                      style={{ borderColor: signal }}
                    />
                  </>
                )}

                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-mono-spec text-[10.5px] font-bold tracking-[0.05em] text-slate-100 sm:text-[11px]">
                      {g.label}
                    </div>
                    <div className="font-mono-spec text-[9px] text-slate-400 sm:text-[9.5px]">
                      {g.sub}
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div
                      className="whitespace-nowrap font-mono-spec text-sm font-bold leading-none sm:text-lg"
                      style={{ color: g.isPrimary ? accent : "#E2E8F0" }}
                    >
                      R² {g.r2 !== null ? g.r2.toFixed(4) : "—"}
                    </div>
                    <div className="font-mono-spec mt-0.5 whitespace-nowrap text-[9px] text-slate-300 sm:text-[9.5px]">
                      {g.extra}
                    </div>
                  </div>
                </div>

                {/* Dyno bar track */}
                <div className="relative mt-2 h-2 w-full overflow-hidden rounded-[1px] bg-slate-800/90 sm:mt-2.5 sm:h-2.5">
                  {/* 0.90 target hairline */}
                  <div
                    aria-hidden="true"
                    className="absolute bottom-0 top-0 z-10 w-px"
                    style={{ left: "90%", backgroundColor: signal }}
                  />
                  <m.div
                    initial={reducedMotion ? false : { scaleX: 0 }}
                    animate={{ scaleX: active ? pct : 0 }}
                    transition={{
                      duration: 0.7,
                      delay: idx * 0.14,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    className="h-full w-full origin-left will-change-transform"
                    style={{
                      backgroundColor: g.isPrimary ? accent : accentBg,
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        {/* Winning engine readout */}
        <div
          className="flex flex-wrap items-center justify-between gap-1.5 rounded-[2px] border px-2.5 py-1.5 font-mono-spec text-[9.5px] sm:px-3 sm:py-2 sm:text-[10px]"
          style={{
            borderColor: "rgba(96,165,250,0.45)",
            backgroundColor: "rgba(29,78,216,0.16)",
          }}
        >
          <span className="font-bold text-slate-100">
            LOCK: {data.winnerClass} ({formatNumber(ru.trees)} trees)
          </span>
          <span className="whitespace-nowrap" style={{ color: signal }}>
            VERIFIED · SEED 42
          </span>
        </div>

        <p className="border-l-2 border-amber-500/60 pl-2.5 font-mono-spec text-[9px] leading-snug text-slate-400 sm:text-[9.5px] sm:leading-relaxed">
          {ru.note}
        </p>
      </div>
    );
  }

  // USA candidate bar dyno race
  const bars = data.usDynoBars;

  return (
    <div
      className={`flex h-full w-full flex-col justify-center ${
        compact ? "gap-2.5 px-3.5 py-4" : "gap-3 px-5 py-10 sm:px-8"
      }`}
    >
      <div className="flex items-center justify-between font-mono-spec text-[10px] uppercase tracking-[0.12em] text-slate-400">
        <span>USA DYNO · VALIDATION R² LEADERBOARD</span>
        <span style={{ color: signal }}>TARGET 0.90</span>
      </div>

      <div className="relative space-y-2">
        {/* Vertical 0.90 target guide across bars */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-5 top-0 z-10 hidden border-r border-dashed sm:block"
          style={{ left: "calc(108px + (100% - 178px) * 0.9)", borderColor: "rgba(245,197,24,0.45)" }}
        />

        {bars.map((bar, idx) => {
          const isNeg = bar.r2 < 0;
          const fillRatio = isNeg ? 0.04 : Math.max(0.05, Math.min(1, bar.r2));
          return (
            <div
              key={bar.id}
              className="relative flex items-center gap-2.5 rounded-[2px] px-2 py-1.5"
              style={
                bar.isWinner
                  ? {
                      border: `1px solid ${accent}`,
                      backgroundColor: "rgba(0,102,79,0.22)",
                    }
                  : {
                      border: "1px solid transparent",
                    }
              }
            >
              {bar.isWinner && (
                <>
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -left-px -top-px h-2 w-2 border-l-2 border-t-2"
                    style={{ borderColor: signal }}
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -right-px -top-px h-2 w-2 border-r-2 border-t-2"
                    style={{ borderColor: signal }}
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -bottom-px -left-px h-2 w-2 border-b-2 border-l-2"
                    style={{ borderColor: signal }}
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -bottom-px -right-px h-2 w-2 border-b-2 border-r-2"
                    style={{ borderColor: signal }}
                  />
                </>
              )}

              <div className="w-24 shrink-0 truncate font-mono-spec text-[10.5px] font-medium text-slate-200">
                {bar.label}
              </div>

              <div className="relative h-3 flex-1 overflow-hidden rounded-[1px] bg-slate-800/90">
                <m.div
                  initial={reducedMotion ? false : { scaleX: 0 }}
                  animate={{ scaleX: active ? fillRatio : 0 }}
                  transition={{
                    duration: 0.65,
                    delay: idx * 0.08,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  className="h-full w-full origin-left will-change-transform"
                  style={{
                    backgroundColor: isNeg
                      ? "#E04A38"
                      : bar.isWinner
                        ? accent
                        : idx >= 3
                          ? "rgba(52,184,150,0.52)"
                          : "rgba(148,163,184,0.42)",
                  }}
                />
              </div>

              <div
                className="w-14 shrink-0 text-right font-mono-spec text-[10.5px] font-bold"
                style={{
                  color: isNeg ? "#F87171" : bar.isWinner ? accent : "#CBD5E1",
                }}
              >
                {bar.r2.toFixed(4)}
              </div>
            </div>
          );
        })}

        {/* Scale axis ticks */}
        <div className="flex items-center gap-2.5 pt-1 font-mono-spec text-[8.5px] text-slate-500">
          <span className="w-24 shrink-0">R² SCALE</span>
          <div className="flex flex-1 justify-between">
            <span>0.00</span>
            <span>0.50</span>
            <span style={{ color: signal }}>0.90</span>
            <span>1.00</span>
          </div>
          <span className="w-14 shrink-0 text-right">VAL</span>
        </div>
      </div>

      {/* Winner held-out lock-on strip */}
      <div
        className="mt-1 flex flex-wrap items-center justify-between gap-2 rounded-[2px] border px-3 py-2 font-mono-spec text-[10px]"
        style={{
          borderColor: "rgba(52,184,150,0.5)",
          backgroundColor: "rgba(0,102,79,0.22)",
        }}
      >
        <span className="font-bold text-slate-100">
          LOCK: {data.winnerClass}
        </span>
        <span style={{ color: signal }}>
          TEST R² {data.testR2 !== null ? data.testR2.toFixed(4) : "—"} · MAE{" "}
          {data.testMae !== null ? formatMoney(data.testMae, "us") : "—"}
        </span>
      </div>
    </div>
  );
}

/**
 * Stage 05: Precision Vernier Caliper Gauge + Odometer Readout + Stamp.
 */
function CaliperStampScene({
  data,
  reducedMotion,
  active,
  compact = false,
}: {
  data: StoryModelData;
  reducedMotion: boolean;
  active: boolean;
  compact?: boolean;
}) {
  const accent = data.isRussia ? "#60A5FA" : "#34B896";
  const accentBg = data.isRussia ? "#1D4ED8" : "#00664F";
  const signal = data.isRussia ? "#D97706" : "#F5C518";
  const c = data.caliper;

  return (
    <div
      className={`flex h-full w-full flex-col items-center justify-center ${
        compact ? "px-4 py-4" : "px-5 py-10 sm:px-8"
      }`}
    >
      <div className="w-full max-w-[460px]">
        {/* Vehicle spec header line */}
        <div className="flex flex-wrap items-baseline justify-between gap-2 font-mono-spec text-[9.5px] uppercase tracking-[0.1em] text-slate-400 sm:text-[10px]">
          <span>BENCHMARK VEHICLE</span>
          <span style={{ color: signal }}>{c.bandName ?? `${c.coveragePct}% TIER`}</span>
        </div>
        <div className="mt-0.5 font-display text-lg font-black tracking-[-0.02em] text-slate-100 sm:mt-1 sm:text-xl">
          {c.vehicleLabel}
        </div>
        <div className="font-mono-spec mt-0.5 text-[9.5px] text-slate-400 sm:text-[10px]">
          {c.vehicleSublabel}
        </div>

        {/* High-contrast Odometer Price Frame */}
        <m.div
          initial={reducedMotion ? false : { opacity: 0, scale: 0.96 }}
          animate={{ opacity: active ? 1 : 0, scale: active ? 1 : 0.96 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className={`relative rounded-[2px] border text-center ${
            compact ? "mt-2.5 px-3 py-3" : "mt-4 px-4 py-4 sm:py-5"
          }`}
          style={{
            borderColor: accent,
            backgroundColor: data.isRussia
              ? "rgba(29,78,216,0.14)"
              : "rgba(0,102,79,0.16)",
          }}
        >
          {/* Corner lock ticks */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -left-px -top-px h-3 w-3 border-l-2 border-t-2"
            style={{ borderColor: signal }}
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -right-px -top-px h-3 w-3 border-r-2 border-t-2"
            style={{ borderColor: signal }}
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-px -left-px h-3 w-3 border-b-2 border-l-2"
            style={{ borderColor: signal }}
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-px -right-px h-3 w-3 border-b-2 border-r-2"
            style={{ borderColor: signal }}
          />

          <div className="font-mono-spec text-[9.5px] uppercase tracking-[0.14em] text-slate-300">
            {data.isRussia ? "ПТС EST. ADVERTISED PRICE · RUB" : "EST. ADVERTISED PRICE · USD"}
          </div>
          <div className="font-mono-spec mt-1.5 text-3xl font-bold tracking-[-0.02em] text-white sm:text-4xl">
            {c.priceLabel}
          </div>

          {/* Calibrated stamp pill */}
          <div className="mt-3 flex justify-center">
            <span
              className="font-mono-spec inline-flex items-center gap-1.5 rounded-[2px] border px-2.5 py-1 text-[9.5px] font-bold uppercase tracking-[0.1em] text-white"
              style={{ borderColor: signal, backgroundColor: accentBg }}
            >
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: signal }}
              />
              {c.stampLabel}
            </span>
          </div>
        </m.div>

        {/* Precision Vernier Caliper Bracket SVG */}
        <div className="mt-4">
          <svg
            viewBox="0 0 440 72"
            fill="none"
            role="img"
            aria-label={`Empirical ${c.coveragePct}% caliper bracket from ${c.bandRangeLabel}`}
            className="h-auto w-full"
          >
            {/* Main ruler rail */}
            <line x1="20" y1="26" x2="420" y2="26" stroke="rgba(148,163,184,0.45)" strokeWidth="1.2" />

            {/* Vernier millimeter ticks */}
            {Array.from({ length: 41 }).map((_, i) => {
              const x = 20 + i * 10;
              const isMajor = i % 10 === 0;
              const isMid = i % 5 === 0;
              return (
                <line
                  key={i}
                  x1={x}
                  y1={26}
                  x2={x}
                  y2={isMajor ? 14 : isMid ? 19 : 22}
                  stroke={isMajor ? "#CBD5E1" : "rgba(148,163,184,0.45)"}
                  strokeWidth={isMajor ? 1.2 : 0.8}
                />
              );
            })}

            {/* Highlighted 70% empirical bracket */}
            <m.line
              x1="110"
              y1="26"
              x2="330"
              y2="26"
              stroke={accent}
              strokeWidth="4"
              initial={reducedMotion ? false : { pathLength: 0 }}
              animate={{ pathLength: active ? 1 : 0 }}
              transition={{ duration: 0.6, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
            />

            {/* Left caliper jaw */}
            <m.g
              initial={reducedMotion ? false : { x: -24, opacity: 0 }}
              animate={{ x: active ? 0 : -24, opacity: active ? 1 : 0 }}
              transition={{ duration: 0.55, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
            >
              <line x1="110" y1="14" x2="110" y2="44" stroke={accent} strokeWidth="2" />
              <polyline points="110,44 120,44" stroke={accent} strokeWidth="1.5" />
            </m.g>

            {/* Right caliper jaw */}
            <m.g
              initial={reducedMotion ? false : { x: 24, opacity: 0 }}
              animate={{ x: active ? 0 : 24, opacity: active ? 1 : 0 }}
              transition={{ duration: 0.55, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
            >
              <line x1="330" y1="14" x2="330" y2="44" stroke={accent} strokeWidth="2" />
              <polyline points="320,44 330,44" stroke={accent} strokeWidth="1.5" />
            </m.g>

            {/* Center needle pointer */}
            <polygon points="220,28 214,39 226,39" fill={signal} />
            <line x1="220" y1="10" x2="220" y2="28" stroke={signal} strokeWidth="1.6" />

            {/* Bounds labels */}
            <text
              x="110"
              y="60"
              textAnchor="middle"
              fill="#CBD5E1"
              fontSize="10.5"
              fontWeight="600"
              fontFamily="var(--font-ibm-mono), monospace"
            >
              {c.bandLow !== null ? formatMoney(c.bandLow, data.market) : "—"}
            </text>
            <text
              x="220"
              y="60"
              textAnchor="middle"
              fill={signal}
              fontSize="9.5"
              fontWeight="700"
              fontFamily="var(--font-ibm-mono), monospace"
            >
              P15 · {c.coveragePct}% · P85
            </text>
            <text
              x="330"
              y="60"
              textAnchor="middle"
              fill="#CBD5E1"
              fontSize="10.5"
              fontWeight="600"
              fontFamily="var(--font-ibm-mono), monospace"
            >
              {c.bandHigh !== null ? formatMoney(c.bandHigh, data.market) : "—"}
            </text>
          </svg>
        </div>
      </div>
    </div>
  );
}

export function InspectionChamber({
  stageFloat,
  activeStage,
  data,
  market,
  reducedMotion = false,
  compact = false,
  isVisible = true,
}: InspectionChamberProps) {
  const isRussia = market === "ru";
  const clampedStage = Math.max(0, Math.min(4, activeStage));
  const beat = data.beats[clampedStage] ?? data.beats[0];

  const bg = isRussia ? "#0E131E" : "#11161B";
  const borderColor = isRussia ? "#243045" : "#2A333D";
  const gridMinor = isRussia ? "rgba(96,165,250,0.045)" : "rgba(148,163,184,0.045)";
  const gridMajor = isRussia ? "rgba(96,165,250,0.09)" : "rgba(148,163,184,0.09)";
  const accent = isRussia ? "#60A5FA" : "#34B896";
  const accentDot = isRussia ? "#1D4ED8" : "#00664F";
  const signal = isRussia ? "#D97706" : "#F5C518";

  // Smooth layer opacity blending across stages 0..4
  const canvasOpacity =
    clampedStage <= 1 ? 1 : Math.max(0, 1 - smoothstep(1.18, 1.48, stageFloat));
  const xrayOpacity =
    stageFloat < 1.2 || stageFloat > 2.8
      ? clampedStage === 2
        ? 1
        : 0
      : smoothstep(1.25, 1.55, stageFloat) * (1 - smoothstep(2.38, 2.72, stageFloat));
  const dynoOpacity =
    stageFloat < 2.2 || stageFloat > 3.8
      ? clampedStage === 3
        ? 1
        : 0
      : smoothstep(2.35, 2.65, stageFloat) * (1 - smoothstep(3.38, 3.72, stageFloat));
  const caliperOpacity =
    stageFloat < 3.2
      ? clampedStage === 4
        ? 1
        : 0
      : smoothstep(3.35, 3.68, stageFloat);

  const normalizedProgress = clamp01(stageFloat / 4);

  return (
    <div
      className="relative overflow-hidden rounded-[2px] border-2 border-frame shadow-[0_14px_40px_-24px_rgba(0,0,0,0.55)]"
      style={{
        backgroundColor: bg,
        boxShadow: `inset 0 0 0 1px ${borderColor}`,
      }}
    >
      {/* Ultra-subtle millimeter drafting grid */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage: `
            linear-gradient(to right, ${gridMajor} 1px, transparent 1px),
            linear-gradient(to bottom, ${gridMajor} 1px, transparent 1px),
            linear-gradient(to right, ${gridMinor} 1px, transparent 1px),
            linear-gradient(to bottom, ${gridMinor} 1px, transparent 1px)
          `,
          backgroundSize: "64px 64px, 64px 64px, 16px 16px, 16px 16px",
        }}
      />

      <CornerCrosshairs stroke={isRussia ? "rgba(96,165,250,0.55)" : "rgba(52,184,150,0.55)"} />

      {/* Top HUD Bar */}
      <div
        className="relative z-20 flex items-center justify-between gap-2 border-b px-3.5 py-2 sm:px-4"
        style={{ borderColor }}
      >
        <div className="flex min-w-0 items-center gap-2">
          <span
            aria-hidden="true"
            className="h-2 w-2 shrink-0 rounded-full"
            style={{ backgroundColor: accent, boxShadow: `0 0 0 2px ${accentDot}` }}
          />
          <span className="truncate font-mono-spec text-[10px] font-bold uppercase tracking-[0.12em] text-slate-100">
            {beat.hudBadge}
          </span>
        </div>
        <div
          className="shrink-0 font-mono-spec text-[10px] font-semibold uppercase tracking-[0.08em]"
          style={{ color: clampedStage === 4 ? signal : accent }}
        >
          {beat.hudReadout}
        </div>
      </div>

      {/* Main viewport stage stack */}
      <div
        className={`relative w-full overflow-hidden ${
          compact ? "min-h-[290px]" : "h-[min(56svh,440px)]"
        }`}
      >
        {compact ? (
          clampedStage <= 1 ? (
            <div className="h-[290px] w-full sm:h-[320px]">
              <TelemetryStreamCanvas
                stageFloat={clampedStage === 1 ? 0.95 : 0.0}
                activeStage={clampedStage}
                keptFraction={data.keptFraction}
                keptPctLabel={data.keptPctLabel}
                removedLabel={
                  data.removedRows !== undefined ? formatNumber(data.removedRows) : "—"
                }
                isRussia={isRussia}
                reducedMotion={reducedMotion}
                compact
                isVisible={isVisible}
              />
            </div>
          ) : clampedStage === 2 ? (
            <div className="flex min-h-[260px] w-full items-center">
              <BlueprintXRayScene
                data={data}
                stageFloat={2.1}
                reducedMotion={reducedMotion}
                active
              />
            </div>
          ) : clampedStage === 3 ? (
            <div className="flex min-h-[290px] w-full items-center">
              <DynoTelemetryScene
                data={data}
                reducedMotion={reducedMotion}
                active
                compact
              />
            </div>
          ) : (
            <div className="flex min-h-[290px] w-full items-center">
              <CaliperStampScene
                data={data}
                reducedMotion={reducedMotion}
                active
                compact
              />
            </div>
          )
        ) : (
          <>
            {/* Scene 01 & 02: Telemetry Stream & Laser Quality Gate Canvas */}
            <div
              className="absolute inset-0 transition-opacity duration-300 will-change-[opacity]"
              style={{
                opacity: canvasOpacity,
                pointerEvents: clampedStage <= 1 ? "auto" : "none",
              }}
            >
              <TelemetryStreamCanvas
                stageFloat={stageFloat}
                activeStage={clampedStage}
                keptFraction={data.keptFraction}
                keptPctLabel={data.keptPctLabel}
                removedLabel={
                  data.removedRows !== undefined ? formatNumber(data.removedRows) : "—"
                }
                isRussia={isRussia}
                reducedMotion={reducedMotion}
                compact={false}
                isVisible={isVisible}
              />
            </div>

            {/* Scene 03: Blueprint X-Ray Feature Anatomy SVG */}
            <div
              className="absolute inset-0 transition-opacity duration-300 will-change-[opacity]"
              style={{
                opacity: xrayOpacity,
                pointerEvents: clampedStage === 2 ? "auto" : "none",
              }}
            >
              <BlueprintXRayScene
                data={data}
                stageFloat={stageFloat}
                reducedMotion={reducedMotion}
                active={clampedStage === 2 || xrayOpacity > 0.2}
              />
            </div>

            {/* Scene 04: Model Dyno Telemetry */}
            <div
              className="absolute inset-0 transition-opacity duration-300 will-change-[opacity]"
              style={{
                opacity: dynoOpacity,
                pointerEvents: clampedStage === 3 ? "auto" : "none",
              }}
            >
              <DynoTelemetryScene
                data={data}
                reducedMotion={reducedMotion}
                active={clampedStage === 3 || dynoOpacity > 0.2}
              />
            </div>

            {/* Scene 05: Vernier Caliper & Sticker Lock-In */}
            <div
              className="absolute inset-0 transition-opacity duration-300 will-change-[opacity]"
              style={{
                opacity: caliperOpacity,
                pointerEvents: clampedStage === 4 ? "auto" : "none",
              }}
            >
              <CaliperStampScene
                data={data}
                reducedMotion={reducedMotion}
                active={clampedStage === 4 || caliperOpacity > 0.2}
              />
            </div>
          </>
        )}
      </div>

      {/* Bottom Ruler & GPU Progress Track */}
      <div
        className="relative z-20 border-t px-3.5 py-2 sm:px-4"
        style={{ borderColor }}
      >
        <div className="flex items-center justify-between font-mono-spec text-[9px] uppercase tracking-[0.12em] text-slate-400">
          <span>{isRussia ? "ПТС TELEMETRY CHAMBER" : "MONRONEY X-RAY CHAMBER"}</span>
          <div className="flex items-center gap-2">
            {data.beats.map((b, i) => (
              <span
                key={b.index}
                style={{
                  color:
                    i === clampedStage
                      ? signal
                      : i < clampedStage
                        ? accent
                        : "rgba(148,163,184,0.45)",
                  fontWeight: i === clampedStage ? 700 : 500,
                }}
              >
                {b.index}
              </span>
            ))}
          </div>
        </div>
        <div className="mt-1.5 h-[3px] w-full overflow-hidden bg-slate-800/90">
          <div
            className="h-full w-full origin-left will-change-transform transition-transform duration-150"
            style={{
              transform: `scaleX(${Math.max(0.06, normalizedProgress)})`,
              backgroundColor: clampedStage === 4 ? signal : accent,
            }}
          />
        </div>
      </div>
    </div>
  );
}
