import type { PredictRequest } from "./types";

/**
 * Privacy-by-construction allowlist for shareable links.
 * `vin` and `seller_zip` are intentionally excluded and can never appear in URLs.
 */
const SHARE_ALLOWLIST = [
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

export function buildShareQuery(input: Partial<PredictRequest>): string {
  const params = new URLSearchParams();
  for (const key of SHARE_ALLOWLIST) {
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
  if (typeof window === "undefined") {
    return query ? `${basePath}?${query}` : basePath;
  }
  return query
    ? `${window.location.origin}${basePath}?${query}`
    : `${window.location.origin}${basePath}`;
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
