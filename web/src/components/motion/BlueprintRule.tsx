"use client";

import { m, useReducedMotion } from "motion/react";
import { usePressReady } from "./PressContext";

const EASE_PRESS = [0.22, 1, 0.36, 1] as const;

interface BlueprintRuleProps {
  thickness?: "hairline" | "strong";
  accent?: boolean;
  delay?: number;
  mountImmediate?: boolean;
  className?: string;
}

export function BlueprintRule({
  thickness = "hairline",
  accent = false,
  delay = 0,
  mountImmediate = false,
  className = "",
}: BlueprintRuleProps) {
  const reduced = useReducedMotion();
  const pressReady = usePressReady();

  const heightClass = thickness === "strong" ? "h-[2px]" : "h-[1px]";
  const colorClass = accent
    ? "bg-[var(--press-accent)]"
    : thickness === "strong"
      ? "bg-frame"
      : "bg-hairline";

  if (reduced) {
    return (
      <div
        aria-hidden="true"
        className={`w-full ${heightClass} ${colorClass} ${className}`}
      />
    );
  }

  if (mountImmediate) {
    return (
      <m.div
        aria-hidden="true"
        initial={{ scaleX: 0 }}
        animate={pressReady ? { scaleX: 1 } : { scaleX: 0 }}
        transition={{ duration: 0.65, delay, ease: EASE_PRESS }}
        className={`w-full origin-left will-change-transform ${heightClass} ${colorClass} ${className}`}
      />
    );
  }

  return (
    <m.div
      aria-hidden="true"
      initial={{ scaleX: 0 }}
      whileInView={{ scaleX: 1 }}
      viewport={{ once: true, amount: 0.25 }}
      transition={{ duration: 0.65, delay, ease: EASE_PRESS }}
      className={`w-full origin-left will-change-transform ${heightClass} ${colorClass} ${className}`}
    />
  );
}
