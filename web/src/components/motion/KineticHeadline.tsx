"use client";

import * as React from "react";
import { m, useReducedMotion } from "motion/react";
import { usePressReady } from "./PressContext";

const EASE_PRESS = [0.22, 1, 0.36, 1] as const;

interface KineticHeadlineProps {
  lines: React.ReactNode[];
  className?: string;
  as?: "h1" | "h2";
  waitForPreloader?: boolean;
  registrationTag?: string;
  accentRuleLineIndex?: number;
  delayOffset?: number;
}

export function KineticHeadline({
  lines,
  className = "",
  as = "h1",
  waitForPreloader = true,
  registrationTag,
  accentRuleLineIndex,
  delayOffset = 0,
}: KineticHeadlineProps) {
  const reduced = useReducedMotion();
  const pressReady = usePressReady();
  const ready = !waitForPreloader || pressReady;
  const Heading = as;

  return (
    <div className="space-y-3">
      {registrationTag && (
        <div className="flex items-center">
          {reduced ? (
            <span className="font-mono-spec inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-accent-text">
              <span
                aria-hidden="true"
                className="inline-block h-1.5 w-1.5 bg-[var(--press-accent)]"
              />
              {registrationTag}
            </span>
          ) : (
            <m.span
              initial={{ clipPath: "inset(0 100% 0 0)", opacity: 0 }}
              animate={
                ready
                  ? { clipPath: "inset(0 0% 0 0)", opacity: 1 }
                  : { clipPath: "inset(0 100% 0 0)", opacity: 0 }
              }
              transition={{ duration: 0.55, delay: delayOffset, ease: EASE_PRESS }}
              className="font-mono-spec inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-accent-text will-change-transform"
            >
              <span
                aria-hidden="true"
                className="inline-block h-1.5 w-1.5 bg-[var(--press-accent)]"
              />
              {registrationTag}
            </m.span>
          )}
        </div>
      )}

      <Heading className={className}>
        {lines.map((line, idx) => {
          const isAccented = accentRuleLineIndex === idx;
          if (reduced) {
            return (
              <span key={idx} className="block">
                {isAccented ? (
                  <span className="relative inline-block">
                    {line}
                    <span
                      aria-hidden="true"
                      className="absolute -bottom-[2px] left-0 right-0 h-[3px] bg-[var(--press-accent)] sm:h-[4px]"
                    />
                  </span>
                ) : (
                  line
                )}
              </span>
            );
          }

          return (
            <span
              key={idx}
              className="block overflow-hidden -mb-[0.1em] pb-[0.1em]"
            >
              <m.span
                initial={{ y: "115%", opacity: 0 }}
                animate={
                  ready
                    ? { y: "0%", opacity: 1 }
                    : { y: "115%", opacity: 0 }
                }
                transition={{
                  duration: 0.7,
                  delay: delayOffset + idx * 0.08,
                  ease: EASE_PRESS,
                }}
                className="inline-block will-change-transform"
              >
                {isAccented ? (
                  <span className="relative inline-block">
                    {line}
                    <m.span
                      aria-hidden="true"
                      initial={{ scaleX: 0 }}
                      animate={ready ? { scaleX: 1 } : { scaleX: 0 }}
                      transition={{
                        duration: 0.55,
                        delay: delayOffset + idx * 0.08 + 0.42,
                        ease: EASE_PRESS,
                      }}
                      className="absolute -bottom-[2px] left-0 right-0 h-[3px] origin-left bg-[var(--press-accent)] will-change-transform sm:h-[4px]"
                    />
                  </span>
                ) : (
                  line
                )}
              </m.span>
            </span>
          );
        })}
      </Heading>
    </div>
  );
}

interface KineticSubheadingProps {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  waitForPreloader?: boolean;
}

export function KineticSubheading({
  children,
  className = "",
  delay = 0.18,
  waitForPreloader = true,
}: KineticSubheadingProps) {
  const reduced = useReducedMotion();
  const pressReady = usePressReady();
  const ready = !waitForPreloader || pressReady;

  if (reduced) {
    return <div className={className}>{children}</div>;
  }

  return (
    <m.div
      initial={{ y: 16, opacity: 0 }}
      animate={ready ? { y: 0, opacity: 1 } : { y: 16, opacity: 0 }}
      transition={{ duration: 0.55, delay, ease: EASE_PRESS }}
      className={`will-change-transform ${className}`}
    >
      {children}
    </m.div>
  );
}
