"use client";

import * as React from "react";
import { useRef } from "react";
import { m, useReducedMotion, useScroll, useSpring, useTransform } from "motion/react";

/**
 * Thin GPU-accelerated reading/spec progress rule pinned to the bottom edge of the sticky header.
 */
export function ScrollSpecRule() {
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 220,
    damping: 32,
    restDelta: 0.001,
  });

  if (reduced) return null;

  return (
    <m.div
      aria-hidden="true"
      style={{ scaleX }}
      className="pointer-events-none absolute inset-x-0 bottom-0 z-40 h-[2px] origin-left bg-accent/80 will-change-transform"
    />
  );
}

interface ParallaxTickProps {
  children: React.ReactNode;
  range?: number;
  className?: string;
}

/**
 * Subtle scroll-linked vertical shift for technical captions and registration ticks.
 * Animates strictly transform: translate3d (zero layout reflow).
 */
function ParallaxTickMotion({
  children,
  range = 8,
  className = "",
}: ParallaxTickProps) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "end start"],
  });
  const y = useTransform(scrollYProgress, [0, 1], [-range, range]);

  return (
    <div ref={ref} className={className}>
      <m.div style={{ y }} className="will-change-transform">
        {children}
      </m.div>
    </div>
  );
}

export function ParallaxTick({
  children,
  range = 8,
  className = "",
}: ParallaxTickProps) {
  const reduced = useReducedMotion();

  if (reduced) {
    return <div className={className}>{children}</div>;
  }

  return (
    <ParallaxTickMotion range={range} className={className}>
      {children}
    </ParallaxTickMotion>
  );
}
