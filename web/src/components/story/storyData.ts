import { formatMoney, formatNumber } from "@/lib/format";
import type { ErrorBand, InsightsData, MarketId, MetricsData } from "@/lib/types";

export interface TelemetryChip {
  label: string;
  value: string;
  tone?: "default" | "accent" | "signal" | "danger";
}

export interface StageBeat {
  index: string;
  shortLabel: string;
  hudBadge: string;
  hudReadout: string;
  title: string;
  metric: string;
  detail: string;
  chips: TelemetryChip[];
}

export interface DynoBar {
  id: string;
  label: string;
  fullName: string;
  r2: number;
  mae: number | null;
  isWinner: boolean;
}

export interface RuDynoData {
  fullTestR2: number | null;
  fullTestMae: number | null;
  fullTestMdape: number | null;
  fullTestRows: number | null;
  slice2025R2: number | null;
  slice2025Mae: number | null;
  slice2025Mdape: number | null;
  slice2025Rows: number | null;
  trees: number;
  note: string;
}

export interface FeatureZone {
  id: string;
  label: string;
  sublabel: string;
  features: string[];
  anchorX: number;
  anchorY: number;
  calloutX: number;
  calloutY: number;
  align: "left" | "right";
}

export interface CaliperData {
  vehicleLabel: string;
  vehicleSublabel: string;
  price: number | null;
  priceLabel: string;
  bandLow: number | null;
  bandHigh: number | null;
  bandRangeLabel: string;
  coveragePct: number;
  bandName: string | null;
  stampLabel: string;
}

export interface StoryModelData {
  market: MarketId;
  isRussia: boolean;
  rawRows: number | undefined;
  cleanRows: number | undefined;
  removedRows: number | undefined;
  keptFraction: number;
  keptPctLabel: string;
  filterCount: number;
  featureCount: number;
  modelCount: number;
  winnerLabel: string;
  winnerClass: string;
  winnerTrees: number;
  testR2: number | null;
  testMae: number | null;
  testMdape: number | null;
  usDynoBars: DynoBar[];
  ruDyno: RuDynoData;
  featureZones: FeatureZone[];
  caliper: CaliperData;
  beats: StageBeat[];
}

const US_DYNO_ORDER = [
  { match: "Baseline", label: "Baseline" },
  { match: "Linear Regression", label: "Linear" },
  { match: "Decision Tree", label: "Decision Tree" },
  { match: "Random Forest", label: "Random Forest" },
  { match: "XGBoost", label: "XGBoost" },
  { match: "LightGBM", label: "LightGBM" },
];

function findErrorBand(
  bands: ErrorBand[] | undefined,
  price: number | undefined,
  isRussia: boolean
): ErrorBand | undefined {
  if (!bands || bands.length === 0 || price === undefined) return undefined;
  return bands.find((b) => {
    const min = isRussia ? b.min_rub : b.min_usd;
    const max = isRussia ? b.max_rub : b.max_usd;
    if (min === undefined) return false;
    return price >= min && (max === null || max === undefined || price < max);
  });
}

export function buildStoryModelData(
  insights: InsightsData | null,
  metrics: MetricsData | null,
  market: MarketId
): StoryModelData {
  const isRussia = market === "ru";
  const funnel = insights?.cleaning_funnel ?? [];
  const rawRows = funnel[0]?.rows;
  const cleanRows = funnel.length > 0 ? funnel[funnel.length - 1]?.rows : undefined;
  const removedRows =
    rawRows !== undefined && cleanRows !== undefined ? Math.max(0, rawRows - cleanRows) : undefined;
  const filterCount = funnel.length > 1 ? funnel.length - 1 : isRussia ? 5 : 6;
  const keptFraction =
    rawRows !== undefined && cleanRows !== undefined && rawRows > 0
      ? cleanRows / rawRows
      : isRussia
        ? 0.9679
        : 0.517;
  const keptPctLabel = `${(keptFraction * 100).toFixed(1)}%`;

  const featureCount = metrics?.features?.length ?? (isRussia ? 23 : 17);
  const modelCount = metrics?.leaderboard?.length ?? (isRussia ? 9 : 8);
  const winnerLabel = metrics?.winner ?? "LightGBM";
  const winnerClass = metrics?.final_model_class ?? "LGBMRegressor";
  const winnerTrees = Number(
    metrics?.final_model_params?.n_estimators ?? (isRussia ? 2000 : 1000)
  );

  const testR2 = metrics?.test_scores?.R2 ?? null;
  const testMae = metrics?.test_scores?.MAE ?? null;
  const testMdape = metrics?.test_scores?.MdAPE ?? null;

  // USA Dyno candidate bars derived strictly from metrics.leaderboard
  const usDynoBars: DynoBar[] = [];
  if (!isRussia && metrics?.leaderboard) {
    for (const target of US_DYNO_ORDER) {
      const row = metrics.leaderboard.find((r) => r.model === target.match);
      if (row && row.R2 !== null) {
        usDynoBars.push({
          id: target.match,
          label: target.label,
          fullName: row.model,
          r2: row.R2,
          mae: row.MAE,
          isWinner: row.is_winner,
        });
      }
    }
  }

  // Russia held-out dyno telemetry derived strictly from metrics_ru.json
  const newest = metrics?.newest_year_check;
  const ruDyno: RuDynoData = {
    fullTestR2: testR2,
    fullTestMae: testMae,
    fullTestMdape: testMdape,
    fullTestRows: metrics?.split?.test_rows ?? null,
    slice2025R2: newest?.held_out_test_scores?.R2 ?? null,
    slice2025Mae: newest?.held_out_test_scores?.MAE ?? null,
    slice2025Mdape: newest?.held_out_test_scores?.MdAPE ?? null,
    slice2025Rows: newest?.held_out_test_newest_year_rows ?? null,
    trees: winnerTrees,
    note:
      metrics?.leaderboard_note ??
      "Untuned 300k-sample validation scores for the other 8 Colab candidate models were not persisted in the saved .pkl and are intentionally omitted.",
  };

  // Sample car caliper bounds derived strictly from insights.sample_car_check + error_bands
  const samplePrice = isRussia
    ? insights?.sample_car_check?.estimated_price_rub
    : insights?.sample_car_check?.estimated_price_usd;
  const matchedBand = findErrorBand(insights?.error_bands, samplePrice, isRussia);
  const coveragePct = insights?.typical_range_percentiles?.coverage_pct ?? 70;
  const bandLow =
    samplePrice !== undefined && matchedBand
      ? Math.round(samplePrice + matchedBand.p15)
      : null;
  const bandHigh =
    samplePrice !== undefined && matchedBand
      ? Math.round(samplePrice + matchedBand.p85)
      : null;

  const vehicleLabel = isRussia ? "2018 Toyota Camry" : "2021 Toyota Camry SE";
  const vehicleSublabel =
    insights?.sample_car_check?.description ??
    (isRussia
      ? "2018 Toyota Camry 2.5 AT (90,000 km, Москва, 2025-06-01)"
      : "2021 Toyota Camry SE, 45,000 miles");

  const caliper: CaliperData = {
    vehicleLabel,
    vehicleSublabel,
    price: samplePrice ?? null,
    priceLabel: samplePrice !== undefined ? formatMoney(samplePrice, market) : "—",
    bandLow,
    bandHigh,
    bandRangeLabel:
      bandLow !== null && bandHigh !== null
        ? `${formatMoney(bandLow, market)}–${formatMoney(bandHigh, market)}`
        : "—",
    coveragePct,
    bandName: matchedBand?.band ?? null,
    stampLabel: `CALIBRATED · ${coveragePct}% EMPIRICAL BAND`,
  };

  // Feature zones mapped onto Stage 03 SVG cutaway vehicle wireframe (viewBox 640x320)
  const featureZones: FeatureZone[] = isRussia
    ? [
        {
          id: "engine",
          label: "ENGINE BAY",
          sublabel: "Powertrain specs",
          features: ["engine_litres", "horsepower", "fuel"],
          anchorX: 468,
          anchorY: 162,
          calloutX: 486,
          calloutY: 56,
          align: "right",
        },
        {
          id: "axle",
          label: "WHEEL / AXLE",
          sublabel: "Odometer & age",
          features: ["mileage_km", "km_per_year", "year"],
          anchorX: 192,
          anchorY: 204,
          calloutX: 38,
          calloutY: 256,
          align: "left",
        },
        {
          id: "cabin",
          label: "CABIN / CHASSIS",
          sublabel: "ПТС attributes",
          features: ["steering левый/правый", "needs_repair", "region", "listing_time"],
          anchorX: 318,
          anchorY: 120,
          calloutX: 38,
          calloutY: 56,
          align: "left",
        },
      ]
    : [
        {
          id: "engine",
          label: "ENGINE / DRIVETRAIN",
          sublabel: "Powertrain layout",
          features: ["fuel", "trans", "drivetrain"],
          anchorX: 472,
          anchorY: 164,
          calloutX: 488,
          calloutY: 56,
          align: "right",
        },
        {
          id: "axle",
          label: "WHEEL / AXLE",
          sublabel: "Wear & age",
          features: ["mileage_miles", "vehicle_age"],
          anchorX: 192,
          anchorY: 204,
          calloutX: 38,
          calloutY: 256,
          align: "left",
        },
        {
          id: "vin",
          label: "BODY / VIN PLATE",
          sublabel: "Identity & market",
          features: ["make_model", "trim", "vin_start", "msrp_usd", "region"],
          anchorX: 320,
          anchorY: 118,
          calloutX: 38,
          calloutY: 56,
          align: "left",
        },
      ];

  const beats: StageBeat[] = isRussia
    ? [
        {
          index: "01",
          shortLabel: "Raw Intake",
          hudBadge: "01 · RAW INTAKE",
          hudReadout:
            rawRows !== undefined
              ? `RAW INTAKE · ${formatNumber(rawRows)}`
              : "RAW INTAKE · LOADING",
          title: "Raw Drom.ru archive stream",
          metric:
            rawRows !== undefined ? `${formatNumber(rawRows)} adverts` : "Loading…",
          detail:
            "Every telemetry packet represents a slice of Drom.ru adverts spanning 2007–2025. Clean rows stream smoothly while flagged outliers, pre-1980 cars, and duplicates pulse in vermilion.",
          chips: [
            { label: "ARCHIVE", value: "2007–2025" },
            {
              label: "CLEAN POOL",
              value: cleanRows !== undefined ? formatNumber(cleanRows) : "—",
              tone: "accent",
            },
            { label: "SOURCE", value: "Drom.ru" },
          ],
        },
        {
          index: "02",
          shortLabel: "Quality Gate",
          hudBadge: "02 · QUALITY GATE",
          hudReadout:
            cleanRows !== undefined
              ? `${keptPctLabel} KEPT · ${formatNumber(cleanRows)}`
              : "QUALITY GATE · SCANNING",
          title: "Laser gate isolates clean stock",
          metric:
            cleanRows !== undefined
              ? `${formatNumber(cleanRows)} kept (${keptPctLabel})`
              : "Loading…",
          detail: `${filterCount} deterministic checkpoints enforce ₽50,000–₽50,000,000 price bounds, production year 1980+, known advert dates, and deduplicate repeated URLs and duplicate cars.`,
          chips: [
            {
              label: "REMOVED",
              value: removedRows !== undefined ? formatNumber(removedRows) : "—",
              tone: "danger",
            },
            { label: "KEPT %", value: keptPctLabel, tone: "accent" },
            { label: "RULES", value: `${filterCount} gates` },
          ],
        },
        {
          index: "03",
          shortLabel: "X-Ray Anatomy",
          hudBadge: "03 · X-RAY ANATOMY",
          hudReadout: `BLUEPRINT · ${featureCount} FEATURES`,
          title: `Blueprint cutaway: ${featureCount} ПТС signals`,
          metric: `Fixed ${metrics?.reference_listing_date ?? "2025-06-01"}`,
          detail:
            "10 median-imputed numeric signals (including listing_time, km_per_year, litres, horsepower, needs_repair) pair with 13 target-encoded Russian attributes such as steering side and region.",
          chips: [
            { label: "FEATURES", value: `${featureCount} inputs`, tone: "accent" },
            { label: "NUMERIC", value: "10 median" },
            { label: "ENCODED", value: "13 target" },
          ],
        },
        {
          index: "04",
          shortLabel: "Model Dyno",
          hudBadge: "04 · MODEL DYNO",
          hudReadout:
            testR2 !== null ? `DYNO LOCK · R² ${testR2.toFixed(4)}` : "MODEL DYNO · READY",
          title: "Held-out dyno verification",
          metric:
            testR2 !== null
              ? `R² ${testR2.toFixed(4)} · MdAPE ${testMdape !== null ? `${testMdape.toFixed(2)}%` : "—"}`
              : "Loading…",
          detail: `Evaluated untouched on ${metrics?.split?.test_rows ? formatNumber(metrics.split.test_rows) : "1,763,582"} held-out rows from the 70/15/15 split (seed 42). Other Colab candidates are unpersisted and omitted honestly.`,
          chips: [
            { label: "WINNING ENGINE", value: `${winnerClass}`, tone: "accent" },
            { label: "TREES", value: formatNumber(winnerTrees), tone: "signal" },
            {
              label: "2025 R²",
              value: ruDyno.slice2025R2 !== null ? ruDyno.slice2025R2.toFixed(4) : "—",
            },
          ],
        },
        {
          index: "05",
          shortLabel: "Caliper Stamp",
          hudBadge: "05 · CALIPER LOCK",
          hudReadout: `STAMP · ${caliper.priceLabel}`,
          title: "Calibrated rouble sticker stamp",
          metric:
            caliper.price !== null
              ? `${caliper.vehicleLabel}: ${caliper.priceLabel}`
              : "Loading…",
          detail:
            "Log-rouble predictions transform via expm1 into RUB and lock between empirical P15–P85 test-set residual calipers for that price tier.",
          chips: [
            { label: `${coveragePct}% BAND`, value: caliper.bandRangeLabel, tone: "accent" },
            { label: "TIER", value: caliper.bandName ?? "—" },
            { label: "UNIT", value: "RUB · expm1", tone: "signal" },
          ],
        },
      ]
    : [
        {
          index: "01",
          shortLabel: "Raw Intake",
          hudBadge: "01 · RAW INTAKE",
          hudReadout:
            rawRows !== undefined
              ? `RAW INTAKE · ${formatNumber(rawRows)}`
              : "RAW INTAKE · LOADING",
          title: "Raw Cars.com telemetry stream",
          metric: rawRows !== undefined ? `${formatNumber(rawRows)} rows` : "Loading…",
          detail:
            "Marketplace listings flow across the intake chamber before filtering. Clean used-car records glide steadily while new inventory, price outliers, malformed VINs, and duplicates pulse in vermilion.",
          chips: [
            { label: "RAW ROWS", value: rawRows !== undefined ? formatNumber(rawRows) : "—" },
            {
              label: "CLEAN POOL",
              value: cleanRows !== undefined ? formatNumber(cleanRows) : "—",
              tone: "accent",
            },
            { label: "SOURCE", value: "Cars.com" },
          ],
        },
        {
          index: "02",
          shortLabel: "Quality Gate",
          hudBadge: "02 · QUALITY GATE",
          hudReadout:
            cleanRows !== undefined
              ? `${keptPctLabel} KEPT · ${formatNumber(cleanRows)}`
              : "QUALITY GATE · SCANNING",
          title: "Laser gate isolates clean VINs",
          metric:
            cleanRows !== undefined
              ? `${formatNumber(cleanRows)} kept (${keptPctLabel})`
              : "Loading…",
          detail: `${filterCount} exact rules keep used cars priced $1,000–$250,000, model year 1990+, mileage 1–400,000 mi, and one deduplicated row per valid 17-character VIN.`,
          chips: [
            {
              label: "REMOVED",
              value: removedRows !== undefined ? formatNumber(removedRows) : "—",
              tone: "danger",
            },
            { label: "KEPT %", value: keptPctLabel, tone: "accent" },
            { label: "RULES", value: `${filterCount} gates` },
          ],
        },
        {
          index: "03",
          shortLabel: "X-Ray Anatomy",
          hudBadge: "03 · X-RAY ANATOMY",
          hudReadout: `BLUEPRINT · ${featureCount} FEATURES`,
          title: `Blueprint cutaway: ${featureCount} features`,
          metric: `CAR_YEAR = ${metrics?.car_year ?? 2026}`,
          detail:
            "6 numeric signals (year, age, mileage, miles/year, MSRP, missing flag) join 11 target-encoded labels including VIN prefix and 3-digit ZIP region across the chassis wireframe.",
          chips: [
            { label: "FEATURES", value: `${featureCount} inputs`, tone: "accent" },
            { label: "NUMERIC", value: "6 signals" },
            { label: "ENCODED", value: "11 target" },
          ],
        },
        {
          index: "04",
          shortLabel: "Model Dyno",
          hudBadge: "04 · MODEL DYNO",
          hudReadout:
            testR2 !== null ? `DYNO LOCK · R² ${testR2.toFixed(4)}` : "MODEL DYNO · READY",
          title: `${modelCount} competing models on the dyno`,
          metric:
            testR2 !== null && testMae !== null
              ? `R² ${testR2.toFixed(4)} · MAE ${formatMoney(testMae, "us")}`
              : "Loading…",
          detail:
            "Evaluated on identical 70/15/15 splits (seed 42). Gradient boosting surges past linear and tree baselines; the tuned LGBMRegressor locks onto the held-out test split.",
          chips: [
            { label: "WINNING ENGINE", value: winnerClass, tone: "accent" },
            { label: "TEST MAE", value: testMae !== null ? formatMoney(testMae, "us") : "—", tone: "signal" },
            {
              label: "TEST ROWS",
              value: metrics?.split?.test_rows ? formatNumber(metrics.split.test_rows) : "—",
            },
          ],
        },
        {
          index: "05",
          shortLabel: "Caliper Stamp",
          hudBadge: "05 · CALIPER LOCK",
          hudReadout: `STAMP · ${caliper.priceLabel}`,
          title: "Calibrated sticker lock-in",
          metric:
            caliper.price !== null
              ? `${caliper.vehicleLabel}: ${caliper.priceLabel}`
              : "Loading…",
          detail:
            "Log-price predictions convert via expm1 to USD and lock between the empirical 15th–85th percentile test-error caliper bracket for that vehicle's price tier.",
          chips: [
            { label: `${coveragePct}% BAND`, value: caliper.bandRangeLabel, tone: "accent" },
            { label: "TIER", value: caliper.bandName ?? "—" },
            { label: "UNIT", value: "USD · expm1", tone: "signal" },
          ],
        },
      ];

  return {
    market,
    isRussia,
    rawRows,
    cleanRows,
    removedRows,
    keptFraction,
    keptPctLabel,
    filterCount,
    featureCount,
    modelCount,
    winnerLabel,
    winnerClass,
    winnerTrees,
    testR2,
    testMae,
    testMdape,
    usDynoBars,
    ruDyno,
    featureZones,
    caliper,
    beats,
  };
}
