"use client";

import * as React from "react";
import { m, useReducedMotion } from "motion/react";
import { usePressReady } from "./PressContext";

const EASE_PRESS = [0.22, 1, 0.36, 1] as const;

interface RevealUpProps {
  children: React.ReactNode;
  index?: number;
  delay?: number;
  as?: "div" | "section" | "article";
  mountImmediate?: boolean;
  className?: string;
}

export function RevealUp({
  children,
  index = 0,
  delay = 0,
  as = "div",
  mountImmediate = false,
  className = "",
}: RevealUpProps) {
  const reduced = useReducedMotion();
  const pressReady = usePressReady();
  const computedDelay = delay + index * 0.07;

  if (reduced) {
    const Tag = as;
    return <Tag className={className}>{children}</Tag>;
  }

  const MotionTag = as === "section" ? m.section : as === "article" ? m.article : m.div;

  if (mountImmediate) {
    return (
      <MotionTag
        initial={{ y: 24, opacity: 0 }}
        animate={pressReady ? { y: 0, opacity: 1 } : { y: 24, opacity: 0 }}
        transition={{ duration: 0.58, delay: computedDelay, ease: EASE_PRESS }}
        className={`will-change-transform ${className}`}
      >
        {children}
      </MotionTag>
    );
  }

  return (
    <MotionTag
      initial={{ y: 24, opacity: 0 }}
      whileInView={{ y: 0, opacity: 1 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.58, delay: computedDelay, ease: EASE_PRESS }}
      className={`will-change-transform ${className}`}
    >
      {children}
    </MotionTag>
  );
}
