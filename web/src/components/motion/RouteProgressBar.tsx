"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { m, useReducedMotion } from "motion/react";

type BarPhase = "idle" | "loading" | "finishing";

export function RouteProgressBar() {
  const pathname = usePathname();
  const reduced = useReducedMotion();
  const [phase, setPhase] = useState<BarPhase>("idle");
  const prevPathnameRef = useRef(pathname);
  const finishTimerRef = useRef<number | null>(null);
  const safetyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (reduced) return;

    const clearTimers = () => {
      if (finishTimerRef.current !== null) {
        window.clearTimeout(finishTimerRef.current);
        finishTimerRef.current = null;
      }
      if (safetyTimerRef.current !== null) {
        window.clearTimeout(safetyTimerRef.current);
        safetyTimerRef.current = null;
      }
    };

    const handleClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
        return;
      }
      const target = e.target as HTMLElement | null;
      const anchor = target?.closest("a[href]") as HTMLAnchorElement | null;
      if (!anchor) return;
      if (anchor.target && anchor.target !== "_self") return;
      if (anchor.hasAttribute("download")) return;

      const href = anchor.getAttribute("href");
      if (!href || href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("tel:")) {
        return;
      }

      let nextUrl: URL;
      try {
        nextUrl = new URL(anchor.href, window.location.href);
      } catch {
        return;
      }

      if (nextUrl.origin !== window.location.origin) return;
      if (nextUrl.pathname === window.location.pathname) return;

      clearTimers();
      setPhase("loading");
      safetyTimerRef.current = window.setTimeout(() => {
        setPhase("idle");
      }, 3500);
    };

    document.addEventListener("click", handleClick, true);
    return () => {
      document.removeEventListener("click", handleClick, true);
      clearTimers();
    };
  }, [reduced]);

  useEffect(() => {
    if (reduced) return;
    if (prevPathnameRef.current === pathname) return;
    prevPathnameRef.current = pathname;

    if (safetyTimerRef.current !== null) {
      window.clearTimeout(safetyTimerRef.current);
      safetyTimerRef.current = null;
    }

    setPhase("finishing");
    if (finishTimerRef.current !== null) {
      window.clearTimeout(finishTimerRef.current);
    }
    finishTimerRef.current = window.setTimeout(() => {
      setPhase("idle");
    }, 460);
  }, [pathname, reduced]);

  if (reduced) return null;

  const animate =
    phase === "loading"
      ? { scaleX: 0.72, opacity: 1 }
      : phase === "finishing"
        ? { scaleX: 1, opacity: 0 }
        : { scaleX: 0, opacity: 0 };

  const transition =
    phase === "loading"
      ? { scaleX: { duration: 0.45, ease: [0.22, 1, 0.36, 1] as const }, opacity: { duration: 0.1 } }
      : phase === "finishing"
        ? { scaleX: { duration: 0.22, ease: "easeOut" as const }, opacity: { duration: 0.24, delay: 0.18 } }
        : { duration: 0 };

  return (
    <m.div
      aria-hidden="true"
      initial={{ scaleX: 0, opacity: 0 }}
      animate={animate}
      transition={transition}
      className="pointer-events-none absolute inset-x-0 -bottom-[2px] z-50 h-[2px] origin-left bg-[var(--press-accent)] will-change-transform"
    />
  );
}
