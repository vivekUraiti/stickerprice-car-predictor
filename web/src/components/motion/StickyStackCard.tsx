"use client";

import * as React from "react";
import { useEffect, useRef, useState } from "react";
import { m, useReducedMotion, useScroll, useTransform } from "motion/react";

interface StickyStackCardProps {
  index: number;
  total?: number;
  children: React.ReactNode;
  className?: string;
}

/**
 * Mobile-first sticky stacking card (360px-767px viewports).
 * Smoothly stacks with subtle GPU-only depth scaling (1 -> 0.965) while scrolling on mobile,
 * and behaves as a crisp zero-overhead container on desktop or reduced-motion.
 */
function StickyStackCardMotion({
  index,
  total = 4,
  children,
  className = "",
}: StickyStackCardProps) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start 18%", "end 8%"],
  });

  const minScale = Math.max(0.94, 1 - (total - index) * 0.012);
  const scale = useTransform(scrollYProgress, [0, 1], [1, minScale]);
  const stickyTopPx = 70 + Math.min(index, 4) * 10;

  return (
    <div
      ref={ref}
      style={{ top: `${stickyTopPx}px`, zIndex: 10 + index }}
      className="sticky"
    >
      <m.div
        style={{ scale, transformOrigin: "top center" }}
        className={`will-change-transform ${className}`}
      >
        {children}
      </m.div>
    </div>
  );
}

export function StickyStackCard({
  index,
  total = 4,
  children,
  className = "",
}: StickyStackCardProps) {
  const reduced = useReducedMotion();
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  if (reduced || !isMobile) {
    return <div className={className}>{children}</div>;
  }

  return (
    <StickyStackCardMotion index={index} total={total} className={className}>
      {children}
    </StickyStackCardMotion>
  );
}
