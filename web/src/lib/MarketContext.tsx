"use client";

import * as React from "react";
import {
  Suspense,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useReducedMotion } from "motion/react";
import type { MarketId } from "./types";

const STORAGE_KEY = "stickerprice.market.v2";

export interface WipeTransitionState {
  id: number;
  target: MarketId;
  active: boolean;
}

interface MarketContextValue {
  market: MarketId;
  isRussia: boolean;
  isUsa: boolean;
  switchMarket: (next: MarketId) => void;
  toggleMarket: () => void;
  wipe: WipeTransitionState | null;
}

const MarketContext = createContext<MarketContextValue>({
  market: "us",
  isRussia: false,
  isUsa: true,
  switchMarket: () => {},
  toggleMarket: () => {},
  wipe: null,
});

function applyDomMarket(m: MarketId) {
  if (typeof document !== "undefined") {
    document.documentElement.dataset.market = m;
  }
}

function MarketUrlSync({
  onUrlMarket,
}: {
  onUrlMarket: (m: MarketId | null) => void;
}) {
  const searchParams = useSearchParams();
  const param = searchParams.get("market");

  useEffect(() => {
    if (param === "ru" || param === "us") {
      onUrlMarket(param);
    } else {
      onUrlMarket(null);
    }
  }, [param, onUrlMarket]);

  return null;
}

export function MarketProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const reduced = useReducedMotion();
  const [market, setMarket] = useState<MarketId>("us");
  const [wipe, setWipe] = useState<WipeTransitionState | null>(null);
  const wipeSeqRef = useRef(0);
  const timersRef = useRef<number[]>([]);

  const clearTimers = () => {
    timersRef.current.forEach((t) => window.clearTimeout(t));
    timersRef.current = [];
  };

  useEffect(() => {
    if (typeof window === "undefined") return;
    const sp = new URLSearchParams(window.location.search);
    const urlM = sp.get("market");
    if (urlM === "ru" || urlM === "us") {
      setMarket(urlM);
      applyDomMarket(urlM);
      try {
        window.localStorage.setItem(STORAGE_KEY, urlM);
      } catch {}
      return;
    }
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === "ru" || saved === "us") {
        setMarket(saved);
        applyDomMarket(saved);
        return;
      }
    } catch {}
    applyDomMarket("us");
  }, []);

  const syncUrlParam = useCallback(
    (next: MarketId) => {
      if (typeof window === "undefined") return;
      const params = new URLSearchParams(window.location.search);
      // Clear market-specific share params when switching countries so zero fields mix
      const otherKeys =
        next === "ru"
          ? [
              "make",
              "model",
              "mileage_miles",
              "msrp_usd",
              "drivetrain",
            ]
          : [
              "brand",
              "name",
              "mileage_km",
              "engine_litres",
              "horsepower",
              "drive",
              "steering",
              "color",
              "region",
              "city",
              "needs_repair",
            ];
      otherKeys.forEach((k) => params.delete(k));
      params.set("market", next);
      const qs = params.toString();
      router.replace(`${pathname}${qs ? `?${qs}` : ""}`, { scroll: false });
    },
    [pathname, router]
  );

  const handleUrlMarket = useCallback((urlM: MarketId | null) => {
    if (!urlM) return;
    setMarket((prev) => {
      if (prev === urlM) return prev;
      applyDomMarket(urlM);
      try {
        window.localStorage.setItem(STORAGE_KEY, urlM);
      } catch {}
      return urlM;
    });
  }, []);

  const commitMarket = useCallback(
    (next: MarketId) => {
      setMarket(next);
      applyDomMarket(next);
      try {
        window.localStorage.setItem(STORAGE_KEY, next);
      } catch {}
      syncUrlParam(next);
    },
    [syncUrlParam]
  );

  const switchMarket = useCallback(
    (next: MarketId) => {
      if (next === market && !wipe?.active) {
        syncUrlParam(next);
        return;
      }
      clearTimers();

      if (reduced) {
        commitMarket(next);
        setWipe(null);
        return;
      }

      const seq = ++wipeSeqRef.current;
      setWipe({ id: seq, target: next, active: true });

      // Swap tokens & layout right at curtain midpoint (~195ms)
      const midTimer = window.setTimeout(() => {
        commitMarket(next);
      }, 195);

      // Clear curtain overlay cleanly after 430ms total sweep
      const endTimer = window.setTimeout(() => {
        setWipe((curr) => (curr && curr.id === seq ? null : curr));
      }, 440);

      timersRef.current.push(midTimer, endTimer);
    },
    [commitMarket, market, reduced, syncUrlParam, wipe?.active]
  );

  const toggleMarket = useCallback(() => {
    switchMarket(market === "us" ? "ru" : "us");
  }, [market, switchMarket]);

  useEffect(() => () => clearTimers(), []);

  const value = useMemo<MarketContextValue>(
    () => ({
      market,
      isRussia: market === "ru",
      isUsa: market === "us",
      switchMarket,
      toggleMarket,
      wipe,
    }),
    [market, switchMarket, toggleMarket, wipe]
  );

  return (
    <MarketContext.Provider value={value}>
      <Suspense fallback={null}>
        <MarketUrlSync onUrlMarket={handleUrlMarket} />
      </Suspense>
      {children}
    </MarketContext.Provider>
  );
}

export function useMarket(): MarketContextValue {
  return useContext(MarketContext);
}
