"use client";

import * as React from "react";
import { m, useReducedMotion } from "motion/react";
import { usePressReady } from "./PressContext";

const EASE_PRESS = [0.22, 1, 0.36, 1] as const;

interface MonroneyCardEntranceProps {
  children: React.ReactNode;
  className?: string;
  "aria-label"?: string;
}

export function MonroneyCardEntrance({
  children,
  className = "",
  "aria-label": ariaLabel,
}: MonroneyCardEntranceProps) {
  const reduced = useReducedMotion();
  const pressReady = usePressReady();

  if (reduced) {
    return (
      <aside aria-label={ariaLabel} className={className}>
        {children}
      </aside>
    );
  }

  return (
    <m.aside
      aria-label={ariaLabel}
      initial={{ y: 24, opacity: 0 }}
      animate={pressReady ? { y: 0, opacity: 1 } : { y: 24, opacity: 0 }}
      transition={{ duration: 0.62, delay: 0.14, ease: EASE_PRESS }}
      className={`will-change-transform ${className}`}
    >
      {children}
    </m.aside>
  );
}

interface AdvertisedBadgeStampProps {
  children?: React.ReactNode;
  className?: string;
}

export function AdvertisedBadgeStamp({
  children = "Advertised Only",
  className = "",
}: AdvertisedBadgeStampProps) {
  const reduced = useReducedMotion();
  const pressReady = usePressReady();

  const baseClass =
    className ||
    "font-mono-spec rounded-[2px] bg-signal px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.06em] text-[#1C2126]";

  if (reduced) {
    return <span className={baseClass}>{children}</span>;
  }

  return (
    <m.span
      initial={{ scale: 1.15, opacity: 0 }}
      animate={pressReady ? { scale: 1, opacity: 1 } : { scale: 1.15, opacity: 0 }}
      transition={{ type: "spring", stiffness: 460, damping: 24, delay: 0.36 }}
      className={`inline-block will-change-transform ${baseClass}`}
    >
      {children}
    </m.span>
  );
}
