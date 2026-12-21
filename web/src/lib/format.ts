export function formatUsd(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(Math.round(value));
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
  if (Math.abs(value) >= 1000) {
    const k = value / 1000;
    return `$${Number.isInteger(k) ? k : k.toFixed(1)}k`;
  }
  return formatUsd(value);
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

export function humanizeFeature(name: string): string {
  const map: Record<string, string> = {
    year: "Model year",
    vehicle_age: "Vehicle age (years)",
    mileage_miles: "Odometer mileage",
    miles_per_year: "Miles per year",
    msrp_usd: "Original MSRP",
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
    region: "Seller ZIP prefix (first 3)",
  };
  return map[name] ?? name;
}
