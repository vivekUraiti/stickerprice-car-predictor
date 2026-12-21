import type { MarketId, PredictRequest, RuPredictRequest } from "./types";

/**
 * Privacy-by-construction allowlist for USA shareable links.
 * `vin` and `seller_zip` are intentionally excluded and can never appear in URLs.
 */
const US_SHARE_ALLOWLIST = [
  "make",
  "model",
  "year",
  "mileage_miles",
  "trim",
  "msrp_usd",
  "fuel",
  "transmission",
  "drivetrain",
  "body_type",
] as const;

const RU_SHARE_ALLOWLIST = [
  "brand",
  "name",
  "year",
  "mileage_km",
  "engine_litres",
  "horsepower",
  "fuel",
  "transmission",
  "drive",
  "steering",
  "body_type",
  "color",
  "trim",
  "region",
  "city",
  "needs_repair",
] as const;

export function withMarketHref(href: string, market: MarketId): string {
  const [pathWithQuery, hash] = href.split("#");
  const [pathname, rawQuery = ""] = pathWithQuery.split("?");
  const params = new URLSearchParams(rawQuery);
  params.set("market", market);
  const qs = params.toString();
  return `${pathname}${qs ? `?${qs}` : ""}${hash ? `#${hash}` : ""}`;
}

export function buildShareQuery(input: Partial<PredictRequest>): string {
  const params = new URLSearchParams();
  params.set("market", "us");
  for (const key of US_SHARE_ALLOWLIST) {
    const val = input[key];
    if (val === null || val === undefined || val === "") continue;
    params.set(key, String(val));
  }
  return params.toString();
}

export function buildShareUrl(
  basePath: "/estimate" | "/what-if",
  input: Partial<PredictRequest>
): string {
  const query = buildShareQuery(input);
  return query ? `${basePath}?${query}` : basePath;
}

export function buildRuShareQuery(input: Partial<RuPredictRequest>): string {
  const params = new URLSearchParams();
  params.set("market", "ru");
  for (const key of RU_SHARE_ALLOWLIST) {
    const val = input[key];
    if (val === null || val === undefined || val === "" || val === false) continue;
    params.set(key, String(val));
  }
  return params.toString();
}

export function buildRuShareUrl(
  basePath: "/estimate" | "/what-if",
  input: Partial<RuPredictRequest>
): string {
  const query = buildRuShareQuery(input);
  return query ? `${basePath}?${query}` : basePath;
}

/**
 * Prepends `window.location.origin` to a relative path.
 * For client event handlers (e.g. clipboard copy) ONLY — never pass to
 * `<Link href>` or `<a href>` during render, as it causes SSR hydration mismatch.
 */
export function toAbsoluteUrl(path: string): string {
  if (typeof window === "undefined") return path;
  return `${window.location.origin}${path}`;
}

/** Absolute USA share URL for client event handlers only (e.g. clipboard copy). */
export function buildAbsoluteShareUrl(
  basePath: "/estimate" | "/what-if",
  input: Partial<PredictRequest>
): string {
  return toAbsoluteUrl(buildShareUrl(basePath, input));
}

/** Absolute Russia share URL for client event handlers only (e.g. clipboard copy). */
export function buildAbsoluteRuShareUrl(
  basePath: "/estimate" | "/what-if",
  input: Partial<RuPredictRequest>
): string {
  return toAbsoluteUrl(buildRuShareUrl(basePath, input));
}

export function parseShareParams(
  searchParams: URLSearchParams
): Partial<PredictRequest> {
  const out: Partial<PredictRequest> = {};
  const make = searchParams.get("make");
  const model = searchParams.get("model");
  const year = searchParams.get("year");
  const mileage = searchParams.get("mileage_miles");
  const trim = searchParams.get("trim");
  const msrp = searchParams.get("msrp_usd");
  const fuel = searchParams.get("fuel");
  const transmission = searchParams.get("transmission");
  const drivetrain = searchParams.get("drivetrain");
  const bodyType = searchParams.get("body_type");

  if (make) out.make = make;
  if (model) out.model = model;
  if (year && Number.isFinite(Number(year))) out.year = Number(year);
  if (mileage && Number.isFinite(Number(mileage))) out.mileage_miles = Number(mileage);
  if (trim) out.trim = trim;
  if (msrp && Number.isFinite(Number(msrp))) out.msrp_usd = Number(msrp);
  if (fuel) out.fuel = fuel;
  if (transmission) out.transmission = transmission;
  if (drivetrain) out.drivetrain = drivetrain;
  if (bodyType) out.body_type = bodyType;

  return out;
}

export function parseRuShareParams(
  searchParams: URLSearchParams
): Partial<RuPredictRequest> {
  const out: Partial<RuPredictRequest> = {};
  const brand = searchParams.get("brand");
  const name = searchParams.get("name");
  const year = searchParams.get("year");
  const km = searchParams.get("mileage_km");
  const litres = searchParams.get("engine_litres");
  const hp = searchParams.get("horsepower");
  const fuel = searchParams.get("fuel");
  const transmission = searchParams.get("transmission");
  const drive = searchParams.get("drive");
  const steering = searchParams.get("steering");
  const bodyType = searchParams.get("body_type");
  const color = searchParams.get("color");
  const trim = searchParams.get("trim");
  const region = searchParams.get("region");
  const city = searchParams.get("city");
  const repair = searchParams.get("needs_repair");

  if (brand) out.brand = brand;
  if (name) out.name = name;
  if (year && Number.isFinite(Number(year))) out.year = Number(year);
  if (km && Number.isFinite(Number(km))) out.mileage_km = Number(km);
  if (litres && Number.isFinite(Number(litres))) out.engine_litres = Number(litres);
  if (hp && Number.isFinite(Number(hp))) out.horsepower = Number(hp);
  if (fuel) out.fuel = fuel;
  if (transmission) out.transmission = transmission;
  if (drive) out.drive = drive;
  if (steering) out.steering = steering;
  if (bodyType) out.body_type = bodyType;
  if (color) out.color = color;
  if (trim) out.trim = trim;
  if (region) out.region = region;
  if (city) out.city = city;
  if (repair === "true" || repair === "1") out.needs_repair = true;

  return out;
}
