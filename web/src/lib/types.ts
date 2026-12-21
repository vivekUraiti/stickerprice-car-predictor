export type MarketId = "us" | "ru";

// ---------------------------------------------------------------------------
// Market 1: USA (Cars.com · USD · miles · CAR_YEAR = 2026)
// ---------------------------------------------------------------------------

export interface VehiclePreset {
  label: string;
  make: string;
  model: string;
  trim?: string;
  year: number;
  mileage_miles: number;
  fuel?: string;
  transmission?: string;
  drivetrain?: string;
  body_type?: string;
}

export interface OptionsData {
  car_year: number;
  year_range: { min: number; max: number };
  mileage_range: { min: number; max: number };
  msrp_range: { min: number; max: number };
  makes: string[];
  models_by_make: Record<string, string[]>;
  trims_by_make_model: Record<string, string[]>;
  fuels: string[];
  transmissions: string[];
  drivetrains: string[];
  body_types: string[];
  popular_presets: VehiclePreset[];
}

export interface PredictRequest {
  make: string;
  model: string;
  year: number;
  mileage_miles: number;
  trim?: string | null;
  msrp_usd?: number | null;
  fuel?: string | null;
  transmission?: string | null;
  drivetrain?: string | null;
  body_type?: string | null;
  vin?: string | null;
  seller_zip?: string | null;
}

export interface PredictResponse {
  market?: "us";
  currency?: "USD";
  distance_unit?: "mi";
  estimated_price_usd: number;
  estimated_price_exact: number;
  range_low_usd: number;
  range_high_usd: number;
  range_coverage_pct: number;
  price_band: string;
  typical_msrp_used: boolean;
  typical_msrp_usd: number | null;
  has_vin: boolean;
  has_msrp: boolean;
  accuracy_note: string | null;
  car_year: number;
  label: string;
}

export interface CurvePoint {
  x: number;
  estimated_price_usd: number;
  range_low_usd: number;
  range_high_usd: number;
}

export interface CurveResponse {
  market?: "us";
  currency?: "USD";
  distance_unit?: "mi";
  vary: "mileage" | "year";
  base_value: number;
  base_price_usd: number;
  points: CurvePoint[];
}

// ---------------------------------------------------------------------------
// Market 2: Russia (Drom.ru 2007–2025 · RUB · km · fixed date 2025-06-01)
// ---------------------------------------------------------------------------

export interface LabeledOption {
  value: string;
  label: string;
}

export interface RuTypicalSpec {
  engine_litres: number;
  horsepower: number;
  fuel: string;
  transmission: string;
  drive: string;
  steering: string;
  body_type: string;
}

export interface RuVehiclePreset {
  label: string;
  brand: string;
  name: string;
  year: number;
  mileage_km: number;
  engine_litres?: number;
  horsepower?: number;
  fuel?: string;
  transmission?: string;
  drive?: string;
  steering?: string;
  body_type?: string;
  color?: string;
  trim?: string;
  region?: string;
  city?: string;
  needs_repair?: boolean;
}

export interface RuOptionsData {
  market: "ru";
  currency: "RUB";
  currency_symbol: "₽";
  distance_unit: "km";
  reference_listing_date: string;
  reference_listing_year: number;
  year_range: { min: number; max: number };
  mileage_km_range: { min: number; max: number };
  engine_litres_range: { min: number; max: number };
  horsepower_range: { min: number; max: number };
  brands: LabeledOption[];
  models_by_brand: Record<string, string[]>;
  year_range_by_model: Record<string, [number, number]>;
  trims_by_model: Record<string, string[]>;
  typical_specs_by_model: Record<string, RuTypicalSpec>;
  fuels: LabeledOption[];
  transmissions: LabeledOption[];
  drives: LabeledOption[];
  steerings: LabeledOption[];
  body_types: LabeledOption[];
  colors: LabeledOption[];
  regions: string[];
  cities_by_region: Record<string, string[]>;
  imputer_medians: Record<string, number>;
  popular_presets: RuVehiclePreset[];
}

export interface RuPredictRequest {
  brand: string;
  name: string;
  year: number;
  mileage_km: number;
  engine_litres?: number | null;
  horsepower?: number | null;
  fuel?: string | null;
  transmission?: string | null;
  drive?: string | null;
  steering?: string | null;
  body_type?: string | null;
  color?: string | null;
  trim?: string | null;
  region?: string | null;
  city?: string | null;
  generation?: number | null;
  restyling?: number | null;
  needs_repair?: boolean;
}

export interface RuPredictResponse {
  market: "ru";
  currency: "RUB";
  distance_unit: "km";
  estimated_price_rub: number;
  estimated_price_exact: number;
  range_low_rub: number;
  range_high_rub: number;
  range_coverage_pct: number;
  price_band: string;
  reference_listing_date: string;
  vehicle_age: number;
  imputed_engine_used: boolean;
  imputed_hp_used: boolean;
  accuracy_note: string | null;
  label: string;
}

export interface RuCurvePoint {
  x: number;
  estimated_price_rub: number;
  range_low_rub: number;
  range_high_rub: number;
}

export interface RuCurveResponse {
  market: "ru";
  currency: "RUB";
  distance_unit: "km";
  vary: "mileage_km" | "year";
  base_value: number;
  base_price_rub: number;
  points: RuCurvePoint[];
}

// ---------------------------------------------------------------------------
// Unified Health & Insights / Metrics Types
// ---------------------------------------------------------------------------

export interface MarketHealthStatus {
  loaded: boolean;
  model: string | null;
  file_size_bytes?: number | null;
  reference?: string | number | null;
}

export interface HealthResponse {
  status: string;
  markets?: {
    us: MarketHealthStatus;
    ru: MarketHealthStatus;
  };
  combined_model_bytes?: number;
  process_rss_mb?: number;
  model_loaded: boolean;
  model_class: string | null;
  car_year: number;
  uptime_seconds: number;
}

export interface CleaningStep {
  step: string;
  label: string;
  rows: number;
  removed: number;
  pct_of_raw: number;
}

export interface ErrorBand {
  band: string;
  min_usd?: number;
  max_usd?: number | null;
  min_rub?: number;
  max_rub?: number | null;
  count: number;
  p15: number;
  p25: number;
  p50: number;
  p75: number;
  p85: number;
  mae: number;
  rmse: number;
  mdape_pct?: number;
}

export interface GainImportanceRow {
  feature: string;
  gain: number;
  gain_share_pct: number;
  splits: number;
  split_share_pct: number;
}

export interface InsightsData {
  market?: MarketId;
  currency?: "USD" | "RUB";
  currency_symbol?: "$" | "₽";
  distance_unit?: "mi" | "km";
  car_year?: number;
  reference_listing_date?: string;
  reference_listing_year?: number;
  dataset_repo: string;
  dataset_license: string;
  date_snapshot: { min_date: string | null; max_date: string | null };
  cleaning_funnel: CleaningStep[];
  data_quality: {
    raw_rows: number;
    clean_rows: number;
    repeated_ids_raw?: number;
    repeated_vins_raw?: number;
    bad_vin_format_raw?: number;
    wrong_vin_check_digit_raw?: number;
    msrp_cents_converted?: number;
    msrp_out_of_range_set_missing?: number;
    repeated_links_raw_approx?: number;
    repeated_same_car_raw_approx?: number;
    out_of_range_mileage_set_missing?: number;
    out_of_range_engine_set_missing?: number;
    out_of_range_hp_set_missing?: number;
  };
  missing_values: Array<{ column: string; missing_pct: number }>;
  price_summary: {
    count: number;
    min: number;
    p10: number;
    p25: number;
    median: number;
    mean: number;
    p75: number;
    p90: number;
    p95: number;
    max: number;
  };
  price_histogram: {
    cap_usd?: number;
    cap_rub?: number;
    overflow_count: number;
    bins: Array<{ bin_start: number; bin_end: number; label: string; count: number }>;
    log10_bins?: Array<{
      log10_start: number;
      log10_end: number;
      price_start_rub: number;
      price_end_rub: number;
      count: number;
    }>;
  };
  price_by_listing_year?: Array<{
    listing_year: number;
    median_price: number;
    p25: number;
    p75: number;
    count: number;
  }>;
  price_by_age: Array<{
    age: number;
    year: number;
    median_price: number;
    p25: number;
    p75: number;
    count: number;
  }>;
  price_by_mileage_band: Array<{
    label: string;
    min_miles?: number;
    max_miles?: number;
    min_km?: number;
    max_km?: number;
    median_price: number;
    p25: number;
    p75: number;
    count: number;
  }>;
  top_makes: {
    all: Array<{ make: string; brand_slug?: string; median_price: number; count: number }>;
    min_500_listings: Array<{ make: string; brand_slug?: string; median_price: number; count: number }>;
    most_common: Array<{ make: string; brand_slug?: string; median_price: number; count: number }>;
  };
  top_regions?: {
    most_common: Array<{ region: string; median_price: number; count: number }>;
    highest_median_min_1000: Array<{ region: string; median_price: number; count: number }>;
  };
  steering_breakdown?: Array<{
    steering: string;
    label: string;
    median_price: number;
    count: number;
  }>;
  permutation_importance: Array<{
    feature: string;
    importance_mean: number;
    importance_std: number;
  }>;
  gain_importance?: GainImportanceRow[];
  actual_vs_predicted_sample: Array<{ actual: number; predicted: number }>;
  error_bands: ErrorBand[];
  typical_range_percentiles: { low: number; high: number; coverage_pct: number };
  sample_car_check: {
    description: string;
    estimated_price_usd?: number;
    estimated_price_rub?: number;
    estimated_price_exact: number;
  };
}

export interface LeaderboardRow {
  rank: number;
  model: string;
  MAE: number | null;
  RMSE: number | null;
  R2: number | null;
  MdAPE?: number | null;
  fit_seconds?: number;
  is_winner: boolean;
  evaluation_basis?: string;
}

export interface TuningAttempt {
  model: string;
  params: Record<string, string | number>;
  MAE: number;
  RMSE: number;
  R2: number;
  delta_r2: number;
  selected: boolean;
  fit_seconds: number;
}

export interface MetricsData {
  market?: MarketId;
  currency?: "USD" | "RUB";
  currency_symbol?: "$" | "₽";
  distance_unit?: "mi" | "km";
  car_year?: number;
  reference_listing_date?: string;
  reference_listing_year?: number;
  dataset_repo: string;
  dataset_config?: string;
  dataset_license: string;
  model_source: string;
  final_model_class: string;
  final_model_params: Record<string, string | number>;
  winner: string;
  target_r2: number;
  target_reached: boolean;
  test_scores: {
    MAE: number;
    RMSE: number;
    R2: number;
    MdAPE?: number;
    MAPE?: number;
  };
  newest_year_check?: {
    newest_year: number;
    dataset_older_adverts: number;
    dataset_newest_year_adverts: number;
    held_out_test_newest_year_rows: number;
    held_out_test_scores: {
      MAE: number;
      RMSE: number;
      R2: number;
      MdAPE: number;
      MAPE: number;
    } | null;
    note: string;
  };
  best_validation_r2?: number | null;
  leaderboard: LeaderboardRow[];
  leaderboard_note?: string;
  tuning_attempts?: TuningAttempt[];
  split: {
    train_rows: number;
    validation_rows: number;
    test_rows: number;
    compare_train_rows: number;
    compare_validation_rows?: number;
    final_train_rows: number;
    seed: number;
    split_log_mean_diff_vs_pkl?: number;
  };
  model_file_size_bytes: number;
  library_versions: Record<string, string>;
  features: string[];
  number_columns?: string[];
  word_columns?: string[];
  gain_importance?: GainImportanceRow[];
}
