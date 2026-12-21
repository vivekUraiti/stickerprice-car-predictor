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
  vary: "mileage" | "year";
  base_value: number;
  base_price_usd: number;
  points: CurvePoint[];
}

export interface HealthResponse {
  status: string;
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
  min_usd: number;
  max_usd: number | null;
  count: number;
  p15: number;
  p25: number;
  p50: number;
  p75: number;
  p85: number;
  mae: number;
  rmse: number;
}

export interface InsightsData {
  car_year: number;
  dataset_repo: string;
  dataset_license: string;
  date_snapshot: { min_date: string | null; max_date: string | null };
  cleaning_funnel: CleaningStep[];
  data_quality: {
    raw_rows: number;
    clean_rows: number;
    repeated_ids_raw: number;
    repeated_vins_raw: number;
    bad_vin_format_raw: number;
    wrong_vin_check_digit_raw: number;
    msrp_cents_converted: number;
    msrp_out_of_range_set_missing: number;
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
    cap_usd: number;
    overflow_count: number;
    bins: Array<{ bin_start: number; bin_end: number; label: string; count: number }>;
  };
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
    min_miles: number;
    max_miles: number;
    median_price: number;
    p25: number;
    p75: number;
    count: number;
  }>;
  top_makes: {
    all: Array<{ make: string; median_price: number; count: number }>;
    min_500_listings: Array<{ make: string; median_price: number; count: number }>;
    most_common: Array<{ make: string; median_price: number; count: number }>;
  };
  permutation_importance: Array<{
    feature: string;
    importance_mean: number;
    importance_std: number;
  }>;
  actual_vs_predicted_sample: Array<{ actual: number; predicted: number }>;
  error_bands: ErrorBand[];
  typical_range_percentiles: { low: number; high: number; coverage_pct: number };
  sample_car_check: {
    description: string;
    estimated_price_usd: number;
    estimated_price_exact: number;
  };
}

export interface LeaderboardRow {
  rank: number;
  model: string;
  MAE: number;
  RMSE: number;
  R2: number;
  fit_seconds: number;
  is_winner: boolean;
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
  car_year: number;
  dataset_repo: string;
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
  };
  best_validation_r2: number | null;
  leaderboard: LeaderboardRow[];
  tuning_attempts: TuningAttempt[];
  split: {
    train_rows: number;
    validation_rows: number;
    test_rows: number;
    compare_train_rows: number;
    final_train_rows: number;
    seed: number;
  };
  model_file_size_bytes: number;
  library_versions: Record<string, string>;
  features: string[];
}
