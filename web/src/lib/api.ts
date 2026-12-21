import type {
  CurveResponse,
  HealthResponse,
  InsightsData,
  MarketId,
  MetricsData,
  OptionsData,
  PredictRequest,
  PredictResponse,
  RuCurveResponse,
  RuOptionsData,
  RuPredictRequest,
  RuPredictResponse,
} from "./types";

function resolveApiBaseUrl(): string {
  const configured = (process.env.NEXT_PUBLIC_API_URL || "")
    .trim()
    .replace(/\/+$/, "");
  if (configured) return configured;

  if (typeof window !== "undefined") {
    const host = window.location.hostname;
    if (host === "localhost" || host === "127.0.0.1") {
      return `${window.location.protocol}//${host}:8000`;
    }
  }
  return "";
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

type StatusListener = (waking: boolean) => void;
const listeners = new Set<StatusListener>();

export function subscribeColdStart(fn: StatusListener): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

function notifyColdStart(waking: boolean): void {
  listeners.forEach((fn) => fn(waking));
}

async function fetchWithColdStart<T>(
  path: string,
  init?: RequestInit,
  retries = 2
): Promise<T> {
  const baseUrl = resolveApiBaseUrl();
  if (!baseUrl) {
    throw new ApiError(
      "API URL is not configured. Set NEXT_PUBLIC_API_URL in your Vercel environment variables.",
      0
    );
  }

  const coldTimer =
    typeof window !== "undefined"
      ? window.setTimeout(() => notifyColdStart(true), 3200)
      : null;

  try {
    for (let attempt = 0; attempt <= retries; attempt++) {
      const controller = new AbortController();
      const timeoutId =
        typeof window !== "undefined"
          ? window.setTimeout(() => controller.abort(), 25_000)
          : null;

      try {
        const res = await fetch(`${baseUrl}${path}`, {
          ...init,
          signal: controller.signal,
          headers: {
            "Content-Type": "application/json",
            ...(init?.headers ?? {}),
          },
        });

        if (
          (res.status === 502 || res.status === 503 || res.status === 504) &&
          attempt < retries
        ) {
          notifyColdStart(true);
          await new Promise((r) => setTimeout(r, 1800 * (attempt + 1)));
          continue;
        }

        if (!res.ok) {
          let message = `Request failed (${res.status})`;
          try {
            const body = await res.json();
            if (Array.isArray(body?.detail) && body.detail[0]?.msg) {
              message = String(body.detail[0].msg).replace(/^Value error,\s*/i, "");
            } else if (typeof body?.detail === "string") {
              message = body.detail;
            }
          } catch {
            // Keep default status message
          }
          throw new ApiError(message, res.status);
        }

        return (await res.json()) as T;
      } catch (err) {
        if (err instanceof ApiError) throw err;
        if (attempt < retries) {
          notifyColdStart(true);
          await new Promise((r) => setTimeout(r, 1800 * (attempt + 1)));
          continue;
        }
        throw new ApiError(
          "Could not reach the pricing API. It may still be waking up—please try again in a moment.",
          0
        );
      } finally {
        if (timeoutId !== null) window.clearTimeout(timeoutId);
      }
    }
    throw new ApiError("Pricing API did not respond.", 0);
  } finally {
    if (coldTimer !== null) window.clearTimeout(coldTimer);
    notifyColdStart(false);
  }
}

export function fetchHealth(): Promise<HealthResponse> {
  return fetchWithColdStart<HealthResponse>("/health", { cache: "no-store" }, 2);
}

// USA Market Endpoints
export function fetchOptions(): Promise<OptionsData> {
  return fetchWithColdStart<OptionsData>("/api/us/options", { cache: "force-cache" }, 2);
}

export function fetchInsights(market: MarketId = "us"): Promise<InsightsData> {
  const path = market === "ru" ? "/api/ru/insights" : "/api/us/insights";
  return fetchWithColdStart<InsightsData>(path, { cache: "force-cache" }, 2);
}

export function fetchMetrics(market: MarketId = "us"): Promise<MetricsData> {
  const path = market === "ru" ? "/api/ru/metrics" : "/api/us/metrics";
  return fetchWithColdStart<MetricsData>(path, { cache: "force-cache" }, 2);
}

export function postPredict(payload: PredictRequest): Promise<PredictResponse> {
  const body = Object.fromEntries(
    Object.entries(payload).filter(([, v]) => v !== undefined && v !== "")
  );
  return fetchWithColdStart<PredictResponse>(
    "/api/us/predict",
    {
      method: "POST",
      body: JSON.stringify(body),
    },
    2
  );
}

export function postCurve(
  payload: PredictRequest & { vary: "mileage" | "year" }
): Promise<CurveResponse> {
  const body = Object.fromEntries(
    Object.entries(payload).filter(([, v]) => v !== undefined && v !== "")
  );
  return fetchWithColdStart<CurveResponse>(
    "/api/us/curve",
    {
      method: "POST",
      body: JSON.stringify(body),
    },
    2
  );
}

// Russia Market Endpoints
export function fetchRuOptions(): Promise<RuOptionsData> {
  return fetchWithColdStart<RuOptionsData>("/api/ru/options", { cache: "force-cache" }, 2);
}

export function postRuPredict(payload: RuPredictRequest): Promise<RuPredictResponse> {
  const body = Object.fromEntries(
    Object.entries(payload).filter(([, v]) => v !== undefined && v !== "" && v !== null)
  );
  return fetchWithColdStart<RuPredictResponse>(
    "/api/ru/predict",
    {
      method: "POST",
      body: JSON.stringify(body),
    },
    2
  );
}

export function postRuCurve(
  payload: RuPredictRequest & { vary: "mileage_km" | "year" }
): Promise<RuCurveResponse> {
  const body = Object.fromEntries(
    Object.entries(payload).filter(([, v]) => v !== undefined && v !== "" && v !== null)
  );
  return fetchWithColdStart<RuCurveResponse>(
    "/api/ru/curve",
    {
      method: "POST",
      body: JSON.stringify(body),
    },
    2
  );
}
