"use client";

import { useRef } from "react";
import { m, useReducedMotion, useScroll, useTransform } from "motion/react";

interface ScrollTypeBandProps {
  text: string;
}

/**
 * Single intentional scroll-linked oversized typographic band on Home.
 */
export function ScrollTypeBand({ text }: ScrollTypeBandProps) {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "end start"],
  });
  const x = useTransform(scrollYProgress, [0, 1], ["2%", "-14%"]);

  return (
    <div
      ref={ref}
      aria-hidden="true"
      className="overflow-hidden border-b border-hairline bg-[#181D22] py-5 text-[#FAFBFC] select-none sm:py-6"
    >
      {reduced ? (
        <div className="font-display whitespace-nowrap px-4 text-3xl font-black tracking-[-0.04em] sm:px-6 sm:text-5xl">
          {text}
        </div>
      ) : (
        <m.div
          style={{ x }}
          className="font-display whitespace-nowrap text-3xl font-black tracking-[-0.04em] will-change-transform sm:text-5xl lg:text-6xl"
        >
          {text} · {text}
        </m.div>
      )}
    </div>
  );
}
