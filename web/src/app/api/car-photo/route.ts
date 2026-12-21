import { NextRequest, NextResponse } from "next/server";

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

const USER_AGENT = "StickerPrice/1.0 (https://stickercarprice.netlify.app)";
const CACHE_MAX_KEYS = 200;
const TTL_FOUND_MS = 24 * 60 * 60 * 1000;
const TTL_MISS_MS = 10 * 60 * 1000;
const OVERALL_TIMEOUT_MS = 4000;

const REJECT_WORDS_RE =
  /(?:^|[^a-z])(interior|dashboard|cockpit|engine|badge|logo|emblem|wheel|wheels|seat|seats|steering|trunk|wreck|crash|diagram|patent)(?:[^a-z]|$)/i;

interface CacheEntry {
  value: CarPhotoResponse;
  expiresAt: number;
}

const memoryCache = new Map<string, CacheEntry>();

function getCached(key: string): CarPhotoResponse | null {
  const entry = memoryCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    memoryCache.delete(key);
    return null;
  }
  // Refresh LRU recency
  memoryCache.delete(key);
  memoryCache.set(key, entry);
  return entry.value;
}

function setCached(key: string, value: CarPhotoResponse): void {
  if (memoryCache.has(key)) {
    memoryCache.delete(key);
  } else if (memoryCache.size >= CACHE_MAX_KEYS) {
    const oldestKey = memoryCache.keys().next().value;
    if (oldestKey !== undefined) {
      memoryCache.delete(oldestKey);
    }
  }
  memoryCache.set(key, {
    value,
    expiresAt: Date.now() + (value.found ? TTL_FOUND_MS : TTL_MISS_MS),
  });
}

function stripHtml(raw: string | undefined): string {
  if (!raw) return "";
  return raw
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#0?39;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

const RU_MODEL_ALIASES: Array<[RegExp, string]> = [
  [/лада\s*веста/gi, "Lada Vesta"],
  [/лада\s*гранта/gi, "Lada Granta"],
  [/лада\s*ларгус/gi, "Lada Largus"],
  [/лада\s*калина/gi, "Lada Kalina"],
  [/лада\s*приора/gi, "Lada Priora"],
  [/лада\s*4x4|нива/gi, "Lada Niva"],
  [/лада/gi, "Lada"],
  [/аурус\s*сенат/gi, "Aurus Senat"],
  [/аурус/gi, "Aurus"],
  [/\(ваз\)/gi, ""],
  [/\(lixiang\)/gi, ""],
];

function normalizeForPhotoSearch(raw: string): string {
  let out = raw;
  for (const [re, rep] of RU_MODEL_ALIASES) {
    out = out.replace(re, rep);
  }
  return out.replace(/\s+/g, " ").trim();
}

function compactNorm(input: string): string {
  return input.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
}

function tokenize(input: string): string[] {
  return input
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((t) => t.length >= 2);
}

interface CommonsImageInfo {
  url?: string;
  thumburl?: string;
  descriptionurl?: string;
  width?: number;
  height?: number;
  thumbwidth?: number;
  thumbheight?: number;
  mime?: string;
  extmetadata?: {
    LicenseShortName?: { value?: string };
    Artist?: { value?: string };
    ImageDescription?: { value?: string };
  };
}

interface CommonsPage {
  title?: string;
  imageinfo?: CommonsImageInfo[];
}

interface CommonsResponse {
  query?: {
    pages?: CommonsPage[];
  };
}

async function fetchJsonWithTimeout<T>(url: string, deadline: number): Promise<T | null> {
  const remaining = deadline - Date.now();
  if (remaining <= 150) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), remaining);

  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        "User-Agent": USER_AGENT,
        Accept: "application/json",
      },
      cache: "no-store",
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function searchWikimediaCommons(
  make: string,
  model: string,
  year: string,
  deadline: number
): Promise<CarPhotoResponse | null> {
  const query = [year, make, model].filter(Boolean).join(" ").trim();
  if (!query) return null;

  const url = new URL("https://commons.wikimedia.org/w/api.php");
  url.searchParams.set("action", "query");
  url.searchParams.set("generator", "search");
  url.searchParams.set("gsrnamespace", "6");
  url.searchParams.set("gsrsearch", query);
  url.searchParams.set("gsrlimit", "8");
  url.searchParams.set("prop", "imageinfo");
  url.searchParams.set("iiprop", "url|mime|dimensions|extmetadata");
  url.searchParams.set("iiurlwidth", "960");
  url.searchParams.set("format", "json");
  url.searchParams.set("formatversion", "2");

  const data = await fetchJsonWithTimeout<CommonsResponse>(url.toString(), deadline);
  const pages = data?.query?.pages ?? [];
  if (pages.length === 0) return null;

  const makeCompact = compactNorm(make);
  const modelCompact = compactNorm(model);
  const makeTokens = tokenize(make);
  const modelTokens = tokenize(model);

  let best: { score: number; result: CarPhotoResponse } | null = null;

  for (const page of pages) {
    const info = page.imageinfo?.[0];
    if (!info) continue;

    const mime = (info.mime ?? "").toLowerCase();
    if (mime !== "image/jpeg" && mime !== "image/webp") continue;

    const width = info.width ?? 0;
    const height = info.height ?? 0;
    if (width < 500 || height <= 0 || width <= height) continue;

    const ratio = width / height;
    if (ratio < 1.15 || ratio > 2.4) continue;

    const rawTitle = (page.title ?? "").replace(/^File:/i, "").replace(/\.[^.]+$/, "");
    const description = stripHtml(info.extmetadata?.ImageDescription?.value);
    const haystack = `${rawTitle} ${description}`;

    if (REJECT_WORDS_RE.test(haystack)) continue;

    const titleCompact = compactNorm(rawTitle);
    const haystackCompact = compactNorm(haystack);

    const hasMake =
      makeCompact.length > 0 &&
      (haystackCompact.includes(makeCompact) ||
        makeTokens.every((t) => rawTitle.toLowerCase().includes(t)));
    const hasModel =
      modelCompact.length > 0 &&
      (haystackCompact.includes(modelCompact) ||
        modelTokens.every((t) => rawTitle.toLowerCase().includes(t)));

    // Require at least model relevance so random search hits are rejected
    if (modelCompact.length > 0 && !hasModel) continue;

    const hasYear = year.length === 4 && haystack.includes(year);
    const titleHasYear = year.length === 4 && rawTitle.includes(year);

    let score = 0;
    if (hasMake && hasModel) score += 45;
    else if (hasModel) score += 20;
    if (titleCompact.includes(modelCompact)) score += 15;
    if (titleCompact.includes(makeCompact)) score += 10;
    if (titleHasYear) score += 30;
    else if (hasYear) score += 15;

    // Prefer clean 3/4 exterior aspect ratios
    if (ratio >= 1.3 && ratio <= 1.85) score += 15;
    else score += 5;

    if (width >= 960) score += 10;
    if (mime === "image/jpeg") score += 4;

    const imageUrl = info.thumburl || info.url;
    if (!imageUrl) continue;

    if (!best || score > best.score) {
      const license = stripHtml(info.extmetadata?.LicenseShortName?.value) || "CC License";
      const authorRaw = stripHtml(info.extmetadata?.Artist?.value);
      const author = authorRaw ? authorRaw.slice(0, 80) : undefined;

      best = {
        score,
        result: {
          found: true,
          imageUrl,
          title: rawTitle.replace(/_/g, " ").trim(),
          source: "commons",
          license,
          author,
          pageUrl: info.descriptionurl,
          exactYearMatch: hasYear,
        },
      };
    }
  }

  return best?.result ?? null;
}

interface WikiPage {
  title?: string;
  fullurl?: string;
  thumbnail?: {
    source?: string;
    width?: number;
    height?: number;
  };
}

interface WikiResponse {
  query?: {
    pages?: WikiPage[];
  };
}

async function searchWikipediaFallback(
  make: string,
  model: string,
  year: string,
  deadline: number
): Promise<CarPhotoResponse | null> {
  const query = `${make} ${model}`.trim();
  if (!query) return null;

  const url = new URL("https://en.wikipedia.org/w/api.php");
  url.searchParams.set("action", "query");
  url.searchParams.set("generator", "search");
  url.searchParams.set("gsrsearch", query);
  url.searchParams.set("gsrlimit", "3");
  url.searchParams.set("prop", "pageimages|info");
  url.searchParams.set("inprop", "url");
  url.searchParams.set("piprop", "thumbnail");
  url.searchParams.set("pithumbsize", "960");
  url.searchParams.set("format", "json");
  url.searchParams.set("formatversion", "2");

  const data = await fetchJsonWithTimeout<WikiResponse>(url.toString(), deadline);
  const pages = data?.query?.pages ?? [];
  if (pages.length === 0) return null;

  const makeCompact = compactNorm(make);
  const modelCompact = compactNorm(model);
  const fullCompact = compactNorm(`${make} ${model}`);
  const yearNum = year.length === 4 ? Number(year) : 0;

  const ranked = pages
    .map((p) => {
      const thumb = p.thumbnail;
      if (!thumb?.source) return null;
      const srcLower = thumb.source.toLowerCase();
      if (srcLower.includes(".svg") || srcLower.endsWith(".svg.png")) return null;
      const w = thumb.width ?? 0;
      const h = thumb.height ?? 0;
      if (w <= h || h <= 0) return null;
      const ratio = w / h;
      if (ratio < 1.15 || ratio > 2.4) return null;

      const titleLower = (p.title ?? "").toLowerCase();
      const titleCompact = compactNorm(p.title ?? "");
      let score = 0;
      if (titleCompact === fullCompact) score += 45;
      if (makeCompact && titleCompact.includes(makeCompact)) score += 20;
      if (modelCompact && titleCompact.includes(modelCompact)) score += 30;
      // Avoid picking an unrelated sub-trim/variant page (e.g. "Lightning") unless asked
      if (fullCompact && titleCompact.startsWith(fullCompact) && titleCompact.length > fullCompact.length) {
        score -= 8;
      }
      // Prefer the modern minivan generation over discontinued 2004 crossover when year >= 2017
      if (titleLower.includes("pacifica") && yearNum >= 2017) {
        if (titleLower.includes("minivan")) score += 25;
        if (titleLower.includes("crossover")) score -= 25;
      }
      if (ratio >= 1.3 && ratio <= 1.85) score += 10;

      return { score, page: p };
    })
    .filter((item): item is { score: number; page: WikiPage } => item !== null)
    .sort((a, b) => b.score - a.score);

  const winner = ranked[0]?.page;
  if (!winner?.thumbnail?.source) return null;

  return {
    found: true,
    imageUrl: winner.thumbnail.source,
    title: winner.title,
    source: "wikipedia",
    license: "CC / Wikipedia",
    pageUrl: winner.fullurl,
    exactYearMatch: false,
  };
}

export async function GET(req: NextRequest) {
  const params = req.nextUrl.searchParams;
  const rawMake = normalizeForPhotoSearch((params.get("make") ?? "").trim().slice(0, 60));
  let rawModel = normalizeForPhotoSearch((params.get("model") ?? "").trim().slice(0, 80));
  if (rawMake && rawModel.toLowerCase().startsWith(rawMake.toLowerCase() + " ")) {
    rawModel = rawModel.slice(rawMake.length).trim();
  }
  const make = rawMake;
  const model = rawModel;
  const yearRaw = (params.get("year") ?? "").trim();
  const year = /^\d{4}$/.test(yearRaw) ? yearRaw : "";

  if (!make && !model) {
    return NextResponse.json<CarPhotoResponse>(
      { found: false },
      { status: 200 }
    );
  }

  const cacheKey = `${make.toLowerCase()}|${model.toLowerCase()}|${year}`;
  const cached = getCached(cacheKey);
  if (cached) {
    return NextResponse.json<CarPhotoResponse>(cached, {
      status: 200,
      headers: {
        "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800",
      },
    });
  }

  const deadline = Date.now() + OVERALL_TIMEOUT_MS;

  try {
    const commonsResult = await searchWikimediaCommons(make, model, year, deadline);
    if (commonsResult) {
      setCached(cacheKey, commonsResult);
      return NextResponse.json<CarPhotoResponse>(commonsResult, {
        status: 200,
        headers: {
          "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800",
        },
      });
    }

    const wikiResult = await searchWikipediaFallback(make, model, year, deadline);
    if (wikiResult) {
      setCached(cacheKey, wikiResult);
      return NextResponse.json<CarPhotoResponse>(wikiResult, {
        status: 200,
        headers: {
          "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800",
        },
      });
    }
  } catch {
    // Gracefully fall through to { found: false }
  }

  const miss: CarPhotoResponse = { found: false };
  setCached(cacheKey, miss);
  return NextResponse.json<CarPhotoResponse>(miss, {
    status: 200,
    headers: {
      "Cache-Control": "public, s-maxage=600, stale-while-revalidate=3600",
    },
  });
}
