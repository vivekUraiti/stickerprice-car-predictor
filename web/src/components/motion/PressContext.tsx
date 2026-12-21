"use client";

import * as React from "react";
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from "react";

export type PreloaderPhase = "checking" | "running" | "exiting" | "done";

interface PressContextValue {
  preloaderPhase: PreloaderPhase;
  heroReady: boolean;
  beginExit: (skip?: boolean) => void;
  markDone: () => void;
}

const PRELOADER_STORAGE_KEY = "sp_preloader_seen";

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

const defaultContext: PressContextValue = {
  preloaderPhase: "done",
  heroReady: true,
  beginExit: () => {},
  markDone: () => {},
};

const PressContext = createContext<PressContextValue>(defaultContext);

export function PressProvider({ children }: { children: React.ReactNode }) {
  const [preloaderPhase, setPreloaderPhase] = useState<PreloaderPhase>("checking");
  const [heroReady, setHeroReady] = useState(false);
  const exitStartedRef = useRef(false);
  const readyTimerRef = useRef<number | null>(null);

  useIsomorphicLayoutEffect(() => {
    let prefersReduced = false;
    let seen = false;

    try {
      prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    } catch {
      prefersReduced = false;
    }

    try {
      seen = window.sessionStorage.getItem(PRELOADER_STORAGE_KEY) === "1";
    } catch {
      seen = false;
    }

    if (prefersReduced || seen) {
      setPreloaderPhase("done");
      setHeroReady(true);
      return;
    }

    try {
      window.sessionStorage.setItem(PRELOADER_STORAGE_KEY, "1");
    } catch {
      // Ignore storage quota/privacy restrictions
    }

    setPreloaderPhase("running");
    setHeroReady(false);
  }, []);

  const beginExit = useCallback((skip = false) => {
    if (exitStartedRef.current) return;
    exitStartedRef.current = true;
    setPreloaderPhase("exiting");

    try {
      window.dispatchEvent(new CustomEvent("sp:preloader-exit", { detail: { skip } }));
    } catch {
      // Ignore environments without CustomEvent
    }

    if (readyTimerRef.current !== null) {
      window.clearTimeout(readyTimerRef.current);
    }

    if (skip) {
      setHeroReady(true);
    } else {
      readyTimerRef.current = window.setTimeout(() => {
        setHeroReady(true);
      }, 100);
    }
  }, []);

  const markDone = useCallback(() => {
    setPreloaderPhase("done");
    setHeroReady(true);
  }, []);

  useEffect(() => {
    return () => {
      if (readyTimerRef.current !== null) {
        window.clearTimeout(readyTimerRef.current);
      }
    };
  }, []);

  return (
    <PressContext.Provider
      value={{
        preloaderPhase,
        heroReady,
        beginExit,
        markDone,
      }}
    >
      {children}
    </PressContext.Provider>
  );
}

export function usePressContext() {
  return useContext(PressContext);
}

export function usePressReady() {
  const ctx = useContext(PressContext);
  return ctx.heroReady;
}
