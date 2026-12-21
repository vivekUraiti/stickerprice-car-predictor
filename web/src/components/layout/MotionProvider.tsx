"use client";

import * as React from "react";
import { LazyMotion, domMax } from "motion/react";
import { PressProvider } from "@/components/motion/PressContext";

export function MotionProvider({ children }: { children: React.ReactNode }) {
  return (
    <LazyMotion features={domMax}>
      <PressProvider>{children}</PressProvider>
    </LazyMotion>
  );
}
