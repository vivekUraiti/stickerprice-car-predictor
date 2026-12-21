import type { MarketId } from "./types";

export function formatUsd(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(Math.round(value));
}

export function formatRub(value: number): string {
  const rounded = Math.round(value);
  return `₽${new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(rounded)}`;
}

export function formatMoney(value: number, market: MarketId = "us"): string {
  return market === "ru" ? formatRub(value) : formatUsd(value);
}

export function formatUsdExact(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatUsdCompact(value: number): string {
  if (Math.abs(value) >= 1_000_000) {
    const m = value / 1_000_000;
    return `$${Number.isInteger(m) ? m : m.toFixed(1)}M`;
  }
  if (Math.abs(value) >= 1000) {
    const k = value / 1000;
    return `$${Number.isInteger(k) ? k : k.toFixed(1)}k`;
  }
  return formatUsd(value);
}

export function formatRubCompact(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? "−" : "";
  if (abs >= 1_000_000) {
    const m = abs / 1_000_000;
    return `${sign}₽${Number.isInteger(m) ? m : m.toFixed(2).replace(/\.?0+$/, "")}M`;
  }
  if (abs >= 1000) {
    const k = Math.round(abs / 1000);
    return `${sign}₽${k}k`;
  }
  return formatRub(value);
}

export function formatMoneyCompact(value: number, market: MarketId = "us"): string {
  return market === "ru" ? formatRubCompact(value) : formatUsdCompact(value);
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat("en-US").format(Math.round(value));
}

export function formatCompact(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(2)}M`;
  if (value >= 1_000) return `${Math.round(value / 1_000)}k`;
  return String(value);
}

export function formatSignedUsd(value: number): string {
  if (value === 0) return "$0";
  const sign = value > 0 ? "+" : "−";
  return `${sign}${formatUsd(Math.abs(value))}`;
}

export function formatSignedRub(value: number): string {
  if (value === 0) return "₽0";
  const sign = value > 0 ? "+" : "−";
  return `${sign}${formatRub(Math.abs(value))}`;
}

export function formatSignedMoney(value: number, market: MarketId = "us"): string {
  return market === "ru" ? formatSignedRub(value) : formatSignedUsd(value);
}

export function formatDistance(value: number, market: MarketId = "us"): string {
  return `${formatNumber(value)} ${market === "ru" ? "km" : "mi"}`;
}

export function humanizeFeature(name: string): string {
  const map: Record<string, string> = {
    // Shared & USA features
    year: "Production year",
    vehicle_age: "Vehicle age (years)",
    mileage_miles: "Odometer (miles)",
    miles_per_year: "Miles per year",
    msrp_usd: "Original MSRP ($)",
    msrp_missing: "MSRP missing flag",
    make: "Make",
    model: "Model",
    fuel: "Fuel type",
    transmission: "Transmission",
    drivetrain: "Drivetrain",
    body_type: "Body type",
    make_model: "Make + model",
    model_trim: "Model + trim",
    model_year: "Model + year",
    vin_start: "VIN prefix (first 8)",
    region: "Region",
    // Russia Drom.ru features
    listing_time: "Advert date (year + month)",
    mileage_km: "Odometer (km)",
    km_per_year: "Kilometers per year",
    engine_litres: "Engine volume (L)",
    horsepower: "Horsepower (hp)",
    generation: "Generation index",
    restyling: "Restyling index",
    needs_repair: "Needs repair ('ремонт')",
    brand: "Brand slug",
    name: "Brand + model",
    main_trim: "Model + main trim",
    name_year: "Model + production year",
    name_listing_year: "Model + advert year",
    drive: "Drive layout",
    steering: "Steering side (LHD/RHD)",
    color: "Exterior color",
    city: "City",
  };
  return map[name] ?? name;
}
