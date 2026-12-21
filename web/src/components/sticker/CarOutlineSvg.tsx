"use client";

import { useRef } from "react";
import { m, useReducedMotion, useScroll, useTransform } from "motion/react";

interface CarOutlineSvgProps {
  className?: string;
}

/**
 * Original geometric sedan blueprint silhouette (no manufacturer logos).
 * Draws itself with pathLength on mount while wheel hubs rotate gently
 * and subtle scroll parallax glides horizontally (<= 10px mobile, <= 20px desktop).
 */
export function CarOutlineSvg({ className = "" }: CarOutlineSvgProps) {
  const reduced = useReducedMotion();
  const wrapRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: wrapRef,
    offset: ["start end", "end start"],
  });
  const parallaxX = useTransform(scrollYProgress, [0, 1], [-8, 12]);

  return (
    <div ref={wrapRef} className={`overflow-hidden ${className}`}>
      <m.div style={reduced ? undefined : { x: parallaxX }} className="will-change-transform">
        <svg
          viewBox="0 0 640 212"
          fill="none"
          role="img"
          aria-label="Blueprint line drawing of a generic sedan silhouette"
          className="h-auto w-full"
        >
          {/* Blueprint dimension ticks */}
          <m.g
            stroke="currentColor"
            strokeOpacity="0.28"
            strokeWidth="1"
            initial={reduced ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5, delay: 0.55 }}
          >
            <line x1="170" y1="184" x2="494" y2="184" strokeDasharray="3 3" />
            <line x1="170" y1="179" x2="170" y2="189" />
            <line x1="494" y1="179" x2="494" y2="189" />
          </m.g>
          <text
            x="332"
            y="198"
            textAnchor="middle"
            fill="currentColor"
            fillOpacity="0.55"
            fontSize="9.5"
            fontFamily="var(--font-ibm-mono), monospace"
            letterSpacing="0.12em"
          >
            CAR_YEAR 2026 · MONRONEY SPEC BLUEPRINT
          </text>

          {/* Ground hairline */}
          <m.line
            x1="12"
            y1="168"
            x2="628"
            y2="168"
            stroke="currentColor"
            strokeOpacity="0.28"
            strokeWidth="1.5"
            initial={reduced ? false : { pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
          />

          {/* Main body outline */}
          <m.path
            d="M52 146 L52 118 Q56 102 82 96 L158 84 Q205 46 266 42 L396 42 Q448 44 494 82 L556 92 Q588 98 592 120 L592 144 Q590 152 578 152 L536 152 A42 42 0 0 0 452 152 L212 152 A42 42 0 0 0 128 152 L66 152 Q54 152 52 146 Z"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={reduced ? false : { pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.95, ease: [0.22, 1, 0.36, 1] }}
          />

          {/* Greenhouse / windows */}
          <m.path
            d="M180 84 Q218 54 268 51 L316 51 L316 84 Z"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeOpacity="0.7"
            initial={reduced ? false : { pathLength: 0, opacity: 0 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: 0.75, delay: 0.18, ease: [0.22, 1, 0.36, 1] }}
          />
          <m.path
            d="M328 51 L392 51 Q434 53 470 84 L328 84 Z"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeOpacity="0.7"
            initial={reduced ? false : { pathLength: 0, opacity: 0 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: 0.75, delay: 0.28, ease: [0.22, 1, 0.36, 1] }}
          />

          {/* Shoulder crease */}
          <m.path
            d="M90 108 L552 104"
            stroke="var(--accent-primary)"
            strokeWidth="2"
            strokeLinecap="round"
            initial={reduced ? false : { pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.65, delay: 0.32, ease: [0.22, 1, 0.36, 1] }}
          />

          {/* Headlight & taillight accents */}
          <m.path
            d="M562 100 L586 106"
            stroke="var(--accent-signal)"
            strokeWidth="4"
            strokeLinecap="round"
            initial={reduced ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.3, delay: 0.7 }}
          />
          <m.path
            d="M54 106 L74 103"
            stroke="var(--status-danger)"
            strokeWidth="4"
            strokeLinecap="round"
            initial={reduced ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.3, delay: 0.7 }}
          />

          {/* Rear wheel */}
          <g transform="translate(170, 146)">
            <circle r="30" stroke="currentColor" strokeWidth="2.5" fill="var(--bg-canvas)" />
            <m.g
              initial={reduced ? false : { rotate: -140 }}
              animate={{ rotate: 0 }}
              transition={{ duration: 1.05, ease: [0.22, 1, 0.36, 1] }}
            >
              <circle r="16" stroke="currentColor" strokeWidth="1.5" strokeOpacity="0.65" />
              <line x1="-16" y1="0" x2="16" y2="0" stroke="currentColor" strokeWidth="1.5" />
              <line x1="0" y1="-16" x2="0" y2="16" stroke="currentColor" strokeWidth="1.5" />
              <circle r="4" fill="var(--accent-primary)" />
            </m.g>
          </g>

          {/* Front wheel */}
          <g transform="translate(494, 146)">
            <circle r="30" stroke="currentColor" strokeWidth="2.5" fill="var(--bg-canvas)" />
            <m.g
              initial={reduced ? false : { rotate: -140 }}
              animate={{ rotate: 0 }}
              transition={{ duration: 1.05, ease: [0.22, 1, 0.36, 1] }}
            >
              <circle r="16" stroke="currentColor" strokeWidth="1.5" strokeOpacity="0.65" />
              <line x1="-16" y1="0" x2="16" y2="0" stroke="currentColor" strokeWidth="1.5" />
              <line x1="0" y1="-16" x2="0" y2="16" stroke="currentColor" strokeWidth="1.5" />
              <circle r="4" fill="var(--accent-primary)" />
            </m.g>
          </g>
        </svg>
      </m.div>
    </div>
  );
}
