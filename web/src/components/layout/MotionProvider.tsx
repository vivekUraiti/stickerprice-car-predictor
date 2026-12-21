"use client";

import * as React from "react";
import { LazyMotion, domMax } from "motion/react";
import { MarketProvider } from "@/lib/MarketContext";
import { PressProvider } from "@/components/motion/PressContext";
import { MarketTransitionWipe } from "@/components/motion/MarketTransitionWipe";
import { DesktopSmoothScroll } from "@/components/layout/DesktopSmoothScroll";

export function MotionProvider({ children }: { children: React.ReactNode }) {
  return (
    <LazyMotion features={domMax}>
      <MarketProvider>
        <PressProvider>
          <DesktopSmoothScroll />
          <MarketTransitionWipe />
          {children}
        </PressProvider>
      </MarketProvider>
    </LazyMotion>
  );
}
