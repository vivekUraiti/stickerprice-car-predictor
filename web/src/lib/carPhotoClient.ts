"use client";

import { useEffect, useRef, useState } from "react";

export interface CarPhotoResponse {
  found: boolean;
  imageUrl?: string;
  title?: string;
  source?: "commons" | "wikipedia";
  license?: string;
  author?: string;
  pageUrl?: string;
  exactYearMatch?: boolean;
}

const clientPhotoCache = new Map<string, CarPhotoResponse>();
const inflightRequests = new Map<string, Promise<CarPhotoResponse>>();

function makeCacheKey(make: string, model: string, year: number | string): string {
  return `${make.trim().toLowerCase()}|${model.trim().toLowerCase()}|${String(year).trim()}`;
}

async function fetchCarPhoto(
  make: string,
  model: string,
  year: number | string
): Promise<CarPhotoResponse> {
  const key = makeCacheKey(make, model, year);
  const cached = clientPhotoCache.get(key);
  if (cached) return cached;

  const inflight = inflightRequests.get(key);
  if (inflight) return inflight;

  const params = new URLSearchParams();
  if (make.trim()) params.set("make", make.trim());
  if (model.trim()) params.set("model", model.trim());
  if (year) params.set("year", String(year).trim());

  const promise = fetch(`/api/car-photo?${params.toString()}`)
    .then(async (res) => {
      if (!res.ok) return { found: false } as CarPhotoResponse;
      const data = (await res.json()) as CarPhotoResponse;
      clientPhotoCache.set(key, data);
      return data;
    })
    .catch(() => ({ found: false } as CarPhotoResponse))
    .finally(() => {
      inflightRequests.delete(key);
    });

  inflightRequests.set(key, promise);
  return promise;
}

export function useCarPhoto(
  vehicle: { make?: string | null; model?: string | null; year?: number | null },
  enabled: boolean
): { data: CarPhotoResponse | null; loading: boolean } {
  const make = (vehicle.make ?? "").trim();
  const model = (vehicle.model ?? "").trim();
  const year = vehicle.year ? String(vehicle.year) : "";
  const key = makeCacheKey(make, model, year);

  const [state, setState] = useState<{
    key: string;
    data: CarPhotoResponse | null;
    loading: boolean;
  }>(() => {
    const cached = clientPhotoCache.get(key) ?? null;
    return { key, data: cached, loading: false };
  });

  const wasEnabledRef = useRef(false);

  useEffect(() => {
    if (!enabled) {
      wasEnabledRef.current = false;
      return;
    }

    if (!make && !model) {
      setState({ key, data: { found: false }, loading: false });
      wasEnabledRef.current = true;
      return;
    }

    const cached = clientPhotoCache.get(key);
    if (cached) {
      setState({ key, data: cached, loading: false });
      wasEnabledRef.current = true;
      return;
    }

    let cancelled = false;
    const isInitialToggle = !wasEnabledRef.current;
    wasEnabledRef.current = true;

    setState({ key, data: null, loading: true });

    const run = () => {
      fetchCarPhoto(make, model, year).then((res) => {
        if (!cancelled) {
          setState({ key, data: res, loading: false });
        }
      });
    };

    if (isInitialToggle) {
      run();
      return () => {
        cancelled = true;
      };
    }

    const timer = window.setTimeout(run, 350);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [enabled, key, make, model, year]);

  if (!enabled) {
    return { data: clientPhotoCache.get(key) ?? null, loading: false };
  }

  const cached = clientPhotoCache.get(key);
  if (cached) {
    return { data: cached, loading: false };
  }

  return {
    data: state.key === key ? state.data : null,
    loading: state.key === key ? state.loading : true,
  };
}
