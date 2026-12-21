"""StickerPrice ML pipeline and artifact exporter.

Mirrors USA_Used_Car_Price_Prediction_Simple.ipynb verbatim.
Modes:
  --reuse-model PATH   Evaluate an existing model.joblib on the exact test split,
                       run the 9-model comparison + tuning for metrics.json, and
                       export metrics.json, insights.json, and options.json
                       without overwriting the model file.
  --full-train         Train from scratch, tune, fit the final model on up to
                       FINAL_ROWS, and export model.joblib + all JSON artifacts.

Usage (local):
  python -m ml.train --reuse-model ml/artifacts/model.joblib
  python -m ml.train --full-train
"""

from __future__ import annotations

import argparse
import json
import os
import sys
import time
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd
from sklearn.base import clone
from sklearn.compose import ColumnTransformer
from sklearn.dummy import DummyRegressor
from sklearn.ensemble import (
    GradientBoostingRegressor,
    HistGradientBoostingRegressor,
    RandomForestRegressor,
)
from sklearn.impute import SimpleImputer
from sklearn.inspection import permutation_importance
from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import TargetEncoder
from sklearn.tree import DecisionTreeRegressor

from ml.features import (
    CAR_YEAR,
    FEATURES,
    NUMBER_COLUMNS,
    VIN_PATTERN,
    WORD_COLUMNS,
    add_features,
    clean_words,
    get_inputs,
)

TRAIN_ROWS = 200_000
FINAL_ROWS = 300_000
SEED = 42
DATASET_REPO = "KTHESAT/usa-used-car-market-cars-com"
DATASET_FILE = "usa_used_cars_carscom_1_6m.parquet"
TARGET_R2 = 0.90

COLUMNS = [
    "id",
    "vin",
    "make",
    "model",
    "trim",
    "year",
    "price_usd",
    "msrp_usd",
    "mileage_miles",
    "fuel",
    "transmission",
    "drivetrain",
    "body_type",
    "stock_type",
    "seller_zip",
    "last_checked_at",
]

VIN_LETTERS = dict(
    zip(
        "0123456789ABCDEFGHJKLMNPRSTUVWXYZ",
        [
            0, 1, 2, 3, 4, 5, 6, 7, 8, 9,
            1, 2, 3, 4, 5, 6, 7, 8,
            1, 2, 3, 4, 5, 7, 9,
            2, 3, 4, 5, 6, 7, 8, 9,
        ],
    )
)
VIN_WEIGHTS = [8, 7, 6, 5, 4, 3, 2, 10, 0, 9, 8, 7, 6, 5, 4, 3, 2]

PRICE_BANDS: list[tuple[str, float, float]] = [
    ("Under $10k", 0, 10_000),
    ("$10k–$20k", 10_000, 20_000),
    ("$20k–$35k", 20_000, 35_000),
    ("$35k–$50k", 35_000, 50_000),
    ("$50k–$80k", 50_000, 80_000),
    ("$80k+", 80_000, float("inf")),
]

MILEAGE_BANDS: list[tuple[str, int, int]] = [
    ("0–15k", 0, 15_000),
    ("15k–30k", 15_000, 30_000),
    ("30k–45k", 30_000, 45_000),
    ("45k–60k", 45_000, 60_000),
    ("60k–80k", 60_000, 80_000),
    ("80k–100k", 80_000, 100_000),
    ("100k–130k", 100_000, 130_000),
    ("130k–160k", 130_000, 160_000),
    ("160k–200k", 160_000, 200_000),
    ("200k+", 200_000, 400_001),
]

TUNING_GRID: dict[str, list[dict[str, Any]]] = {
    "Decision Tree": [{"max_depth": 14}, {"max_depth": 24}, {"min_samples_leaf": 5}],
    "Random Forest": [{"max_features": 0.33}, {"max_features": 0.7}, {"min_samples_leaf": 1}],
    "Gradient Boosting": [{"learning_rate": 0.05}, {"max_depth": 6}, {"n_estimators": 300}],
    "Hist Gradient Boosting": [{"learning_rate": 0.05}, {"max_leaf_nodes": 63}, {"min_samples_leaf": 50}],
    "XGBoost": [{"max_depth": 6}, {"max_depth": 10}, {"n_estimators": 2000}],
    "LightGBM": [{"num_leaves": 63}, {"num_leaves": 255}, {"n_estimators": 2000}],
    "CatBoost": [{"depth": 6}, {"depth": 10}, {"iterations": 2000}],
}


def get_scores(actual: np.ndarray | pd.Series, predicted: np.ndarray) -> dict[str, float]:
    return {
        "MAE": float(mean_absolute_error(actual, predicted)),
        "RMSE": float(np.sqrt(mean_squared_error(actual, predicted))),
        "R2": float(r2_score(actual, predicted)),
    }


def check_digit_ok(vin: str) -> bool:
    total = sum(VIN_LETTERS[c] * w for c, w in zip(vin, VIN_WEIGHTS))
    return vin[8] == "0123456789X"[total % 11]


def get_library_versions() -> dict[str, str]:
    import joblib as _joblib
    import lightgbm as _lgbm
    import sklearn as _sklearn

    versions = {
        "python": sys.version.split()[0],
        "scikit-learn": _sklearn.__version__,
        "lightgbm": _lgbm.__version__,
        "numpy": np.__version__,
        "pandas": pd.__version__,
        "joblib": _joblib.__version__,
    }
    for mod_name in ("xgboost", "catboost", "pyarrow"):
        try:
            mod = __import__(mod_name)
            versions[mod_name] = getattr(mod, "__version__", "unknown")
        except ImportError:
            pass
    return versions


def resolve_data_path(explicit_path: str | None) -> str:
    path = explicit_path or os.environ.get("CAR_DATA_PATH")
    if path:
        return path
    from huggingface_hub import hf_hub_download

    return hf_hub_download(DATASET_REPO, DATASET_FILE, repo_type="dataset")


def load_and_clean(file_path: str) -> tuple[pd.DataFrame, dict[str, Any]]:
    t0 = time.time()
    print(f"Loading dataset from: {file_path}", flush=True)
    if file_path.endswith(".parquet"):
        data = pd.read_parquet(file_path, columns=COLUMNS)
    else:
        data = pd.read_csv(file_path, usecols=COLUMNS, dtype={"seller_zip": str})

    raw_rows = int(len(data))
    print(f"Loaded {raw_rows:,} rows x {data.shape[1]} cols in {time.time() - t0:.1f}s", flush=True)

    # Hidden missing values -> real NaN (c013)
    data = data.replace(["", "Unknown"], np.nan)
    data["msrp_usd"] = data["msrp_usd"].replace(0, np.nan)

    # Missing percentages (c014)
    missing_pct = (data.isnull().mean() * 100).sort_values(ascending=False)
    missing_values = [
        {"column": col, "missing_pct": round(float(val), 2)}
        for col, val in missing_pct.items()
    ]

    # Duplicate and VIN quality diagnostics (c017-c019)
    repeated_ids = int(data["id"].duplicated().sum())
    repeated_vins = int(data["vin"].duplicated().sum())

    data["vin"] = data["vin"].astype("string").str.upper()
    good_vin_mask = data["vin"].str.match(VIN_PATTERN, na=False).fillna(False)
    bad_vins = int((~good_vin_mask).sum())

    good_vins = data.loc[good_vin_mask, "vin"]
    wrong_check_digit = int((~good_vins.map(check_digit_ok).astype(bool)).sum())

    # Snapshot dates (before dropping last_checked_at)
    date_snapshot: dict[str, str | None] = {"min_date": None, "max_date": None}
    try:
        parsed_dates = pd.to_datetime(data["last_checked_at"], errors="coerce", utc=True).dropna()
        if len(parsed_dates) > 0:
            date_snapshot = {
                "min_date": parsed_dates.min().strftime("%Y-%m-%d"),
                "max_date": parsed_dates.max().strftime("%Y-%m-%d"),
            }
    except Exception:
        pass

    funnel: list[dict[str, Any]] = [
        {
            "step": "raw",
            "label": "Raw listings (Cars.com parquet)",
            "rows": raw_rows,
            "removed": 0,
            "pct_of_raw": 100.0,
        }
    ]

    def record_step(step: str, label: str, prev_len: int, cur_len: int) -> None:
        funnel.append(
            {
                "step": step,
                "label": label,
                "rows": int(cur_len),
                "removed": int(prev_len - cur_len),
                "pct_of_raw": round(100.0 * cur_len / raw_rows, 2),
            }
        )
        print(f"  {label}: {cur_len:,} (-{prev_len - cur_len:,})", flush=True)

    # c021: Used cars only
    prev = len(data)
    data = data[data["stock_type"] == "Used"]
    record_step("used_only", "Used vehicles only", prev, len(data))

    # c022: Sensible prices
    prev = len(data)
    data = data[data["price_usd"].between(1000, 250_000)]
    record_step("price_range", "Price between $1,000 and $250,000", prev, len(data))

    # c023: Core fields & mileage
    prev = len(data)
    data = data.dropna(subset=["make", "model", "year"])
    data = data[(data["year"] >= 1990) & (data["mileage_miles"] > 0) & (data["mileage_miles"] <= 400_000)]
    record_step("core_fields", "Make, model, year >= 1990, mileage 1–400,000", prev, len(data))

    # c024: Valid VIN & dedupe ID then VIN
    prev = len(data)
    data = data[data["vin"].str.match(VIN_PATTERN, na=False).fillna(False)]
    record_step("valid_vin", "Valid 17-character VIN format", prev, len(data))

    prev = len(data)
    data = data.drop_duplicates(subset="id")
    record_step("dedupe_id", "Remove duplicate listing IDs", prev, len(data))

    prev = len(data)
    data = data.drop_duplicates(subset="vin").reset_index(drop=True)
    record_step("dedupe_vin", "Remove duplicate VINs (one listing per car)", prev, len(data))

    # c025: MSRP cents correction & range filter
    in_cents = data["msrp_usd"] >= 1_000_000
    msrp_cents_converted = int(in_cents.sum())
    data.loc[in_cents, "msrp_usd"] = data.loc[in_cents, "msrp_usd"] / 100
    out_of_range = data["msrp_usd"].notna() & ~data["msrp_usd"].between(5000, 500_000)
    msrp_out_of_range = int(out_of_range.sum())
    data.loc[~data["msrp_usd"].between(5000, 500_000), "msrp_usd"] = np.nan

    print(
        f"  MSRP converted from cents: {msrp_cents_converted:,}; out-of-range -> missing: {msrp_out_of_range:,}",
        flush=True,
    )

    diagnostics = {
        "cleaning_funnel": funnel,
        "missing_values": missing_values,
        "date_snapshot": date_snapshot,
        "data_quality": {
            "raw_rows": raw_rows,
            "clean_rows": int(len(data)),
            "repeated_ids_raw": repeated_ids,
            "repeated_vins_raw": repeated_vins,
            "bad_vin_format_raw": bad_vins,
            "wrong_vin_check_digit_raw": wrong_check_digit,
            "msrp_cents_converted": msrp_cents_converted,
            "msrp_out_of_range_set_missing": msrp_out_of_range,
        },
    }
    return data, diagnostics


def build_models() -> dict[str, Any]:
    models: dict[str, Any] = {
        "Baseline": DummyRegressor(strategy="median"),
        "Linear Regression": LinearRegression(),
        "Decision Tree": DecisionTreeRegressor(max_depth=18, min_samples_leaf=10, random_state=SEED),
        "Random Forest": RandomForestRegressor(
            n_estimators=100, min_samples_leaf=3, max_features=0.5, random_state=SEED, n_jobs=-1
        ),
        "Gradient Boosting": GradientBoostingRegressor(n_estimators=200, max_depth=5, random_state=SEED),
        "Hist Gradient Boosting": HistGradientBoostingRegressor(
            max_iter=500, max_leaf_nodes=127, random_state=SEED
        ),
    }
    try:
        from xgboost import XGBRegressor

        models["XGBoost"] = XGBRegressor(
            n_estimators=1000, learning_rate=0.05, max_depth=8, random_state=SEED, n_jobs=-1
        )
    except ImportError:
        print("XGBoost not installed, skipping.", flush=True)

    try:
        from lightgbm import LGBMRegressor

        models["LightGBM"] = LGBMRegressor(
            n_estimators=1000, learning_rate=0.05, num_leaves=127, random_state=SEED, verbose=-1, n_jobs=-1
        )
    except ImportError:
        print("LightGBM not installed, skipping.", flush=True)

    try:
        from catboost import CatBoostRegressor

        models["CatBoost"] = CatBoostRegressor(
            iterations=1000,
            learning_rate=0.08,
            depth=8,
            random_seed=SEED,
            verbose=0,
            allow_writing_files=False,
            thread_count=-1,
        )
    except ImportError:
        print("CatBoost not installed, skipping.", flush=True)

    return models


def build_preparation() -> ColumnTransformer:
    return ColumnTransformer(
        [
            ("numbers", SimpleImputer(strategy="median", keep_empty_features=True), NUMBER_COLUMNS),
            ("words", TargetEncoder(target_type="continuous"), WORD_COLUMNS),
        ]
    )


def compute_options(data: pd.DataFrame) -> dict[str, Any]:
    cleaned = clean_words(data[["make", "model", "trim", "year", "fuel", "transmission", "drivetrain", "body_type", "price_usd"]])
    cleaned["make"] = cleaned["make"].astype(str).str.strip()
    cleaned["model"] = cleaned["model"].astype(str).str.strip()

    makes = sorted(cleaned["make"].dropna().unique().tolist())

    models_by_make: dict[str, list[str]] = {}
    for make, grp in cleaned.groupby("make", sort=True):
        models_by_make[str(make)] = sorted(grp["model"].dropna().unique().tolist())

    trims_by_make_model: dict[str, list[str]] = {}
    trim_df = cleaned.dropna(subset=["trim"]).copy()
    trim_df["trim"] = trim_df["trim"].astype(str).str.strip()
    trim_df = trim_df[(trim_df["trim"] != "") & (trim_df["trim"] != "Unknown")]
    trim_df["make_model"] = trim_df["make"] + " " + trim_df["model"]
    for mm, grp in trim_df.groupby("make_model", sort=True):
        counts = grp["trim"].value_counts()
        kept = counts[counts >= 3].head(40).index.tolist()
        if not kept:
            kept = counts.head(10).index.tolist()
        trims_by_make_model[str(mm)] = sorted(kept)

    def sorted_values(col: str, min_count: int = 10) -> list[str]:
        vc = cleaned[col].dropna().astype(str).str.strip()
        vc = vc[(vc != "") & (vc != "Unknown")].value_counts()
        kept = vc[vc >= min_count].index.tolist()
        return kept

    # Popular preset combos grounded in dataset counts
    preset_candidates = [
        ("Toyota", "Camry", "SE", 2021, 45000, "Gasoline", "Automatic", "FWD", "Sedan"),
        ("Honda", "Civic", "Sport", 2022, 32000, "Gasoline", "CVT", "FWD", "Sedan"),
        ("Ford", "F-150", "XLT", 2021, 48000, "Gasoline", "Automatic", "4WD", "Pickup Truck"),
        ("Tesla", "Model 3", "Long Range", 2022, 29000, "Electric", "Automatic", "AWD", "Sedan"),
        ("Subaru", "Outback", "Limited", 2020, 58000, "Gasoline", "CVT", "AWD", "SUV"),
    ]
    popular_presets = []
    for mk, md, tr, yr, mi, fl, tm, dt, bt in preset_candidates:
        if mk in models_by_make and md in models_by_make[mk]:
            popular_presets.append(
                {
                    "label": f"{yr} {mk} {md} {tr}",
                    "make": mk,
                    "model": md,
                    "trim": tr,
                    "year": yr,
                    "mileage_miles": mi,
                    "fuel": fl,
                    "transmission": tm,
                    "drivetrain": dt,
                    "body_type": bt,
                }
            )

    return {
        "car_year": CAR_YEAR,
        "year_range": {
            "min": int(cleaned["year"].min()),
            "max": int(cleaned["year"].max()),
        },
        "mileage_range": {"min": 1, "max": 400_000},
        "msrp_range": {"min": 5000, "max": 500_000},
        "makes": makes,
        "models_by_make": models_by_make,
        "trims_by_make_model": trims_by_make_model,
        "fuels": sorted_values("fuel", min_count=20),
        "transmissions": sorted_values("transmission", min_count=20),
        "drivetrains": sorted_values("drivetrain", min_count=20),
        "body_types": sorted_values("body_type", min_count=20),
        "popular_presets": popular_presets,
    }


def compute_error_bands(y_actual: np.ndarray, y_pred: np.ndarray) -> list[dict[str, Any]]:
    residuals = y_actual - y_pred  # positive = actual higher than predicted
    bands = []
    for label, lo, hi in PRICE_BANDS:
        mask = (y_pred >= lo) & (y_pred < hi)
        count = int(mask.sum())
        if count == 0:
            continue
        r = residuals[mask]
        bands.append(
            {
                "band": label,
                "min_usd": int(lo),
                "max_usd": None if np.isinf(hi) else int(hi),
                "count": count,
                "p15": round(float(np.percentile(r, 15))),
                "p25": round(float(np.percentile(r, 25))),
                "p50": round(float(np.percentile(r, 50))),
                "p75": round(float(np.percentile(r, 75))),
                "p85": round(float(np.percentile(r, 85))),
                "mae": round(float(np.mean(np.abs(r)))),
                "rmse": round(float(np.sqrt(np.mean(r**2)))),
            }
        )
    return bands


def compute_insights(
    train: pd.DataFrame,
    test: pd.DataFrame,
    test_pred: np.ndarray,
    diagnostics: dict[str, Any],
    perm_importance: list[dict[str, Any]],
    sample_car_price: float,
) -> dict[str, Any]:
    prices = train["price_usd"].to_numpy()
    price_summary = {
        "count": int(len(prices)),
        "min": round(float(np.min(prices))),
        "p10": round(float(np.percentile(prices, 10))),
        "p25": round(float(np.percentile(prices, 25))),
        "median": round(float(np.median(prices))),
        "mean": round(float(np.mean(prices))),
        "p75": round(float(np.percentile(prices, 75))),
        "p90": round(float(np.percentile(prices, 90))),
        "p95": round(float(np.percentile(prices, 95))),
        "max": round(float(np.max(prices))),
    }

    # Readable histogram (50 bins up to $100k + overflow count)
    hist_cap = 100_000
    clipped_prices = prices[prices <= hist_cap]
    overflow_count = int((prices > hist_cap).sum())
    counts, edges = np.histogram(clipped_prices, bins=50, range=(0, hist_cap))
    price_histogram = [
        {
            "bin_start": int(edges[i]),
            "bin_end": int(edges[i + 1]),
            "label": f"${int(edges[i] // 1000)}k",
            "count": int(counts[i]),
        }
        for i in range(len(counts))
    ]

    # Median price by vehicle age (train set)
    age_grp = train.groupby("vehicle_age")["price_usd"].agg(
        count="count",
        median_price="median",
        p25=lambda s: s.quantile(0.25),
        p75=lambda s: s.quantile(0.75),
    ).reset_index()
    age_grp = age_grp[age_grp["count"] >= 50].sort_values("vehicle_age")
    price_by_age = [
        {
            "age": int(row["vehicle_age"]),
            "year": int(CAR_YEAR - row["vehicle_age"]),
            "median_price": round(float(row["median_price"])),
            "p25": round(float(row["p25"])),
            "p75": round(float(row["p75"])),
            "count": int(row["count"]),
        }
        for _, row in age_grp.iterrows()
    ]

    # Median price by mileage band (train set)
    price_by_mileage_band = []
    for label, lo, hi in MILEAGE_BANDS:
        sub = train.loc[(train["mileage_miles"] >= lo) & (train["mileage_miles"] < hi), "price_usd"]
        if len(sub) == 0:
            continue
        price_by_mileage_band.append(
            {
                "label": label,
                "min_miles": lo,
                "max_miles": min(hi, 400_000),
                "median_price": round(float(sub.median())),
                "p25": round(float(sub.quantile(0.25))),
                "p75": round(float(sub.quantile(0.75))),
                "count": int(len(sub)),
            }
        )

    # Top makes by median price (all vs. >= 500 listings) + highest volume
    make_stats = train.groupby("make")["price_usd"].agg(count="count", median_price="median").reset_index()
    top_makes_all = [
        {"make": str(r["make"]), "median_price": round(float(r["median_price"])), "count": int(r["count"])}
        for _, r in make_stats.sort_values("median_price", ascending=False).head(15).iterrows()
    ]
    top_makes_volume = [
        {"make": str(r["make"]), "median_price": round(float(r["median_price"])), "count": int(r["count"])}
        for _, r in make_stats[make_stats["count"] >= 500].sort_values("median_price", ascending=False).head(15).iterrows()
    ]
    most_common_makes = [
        {"make": str(r["make"]), "median_price": round(float(r["median_price"])), "count": int(r["count"])}
        for _, r in make_stats.sort_values("count", ascending=False).head(15).iterrows()
    ]

    # Anonymous actual vs predicted sample (zero PII)
    y_test_arr = test["price_usd"].to_numpy()
    rng = np.random.default_rng(SEED)
    sample_idx = rng.choice(len(y_test_arr), size=min(1500, len(y_test_arr)), replace=False)
    actual_vs_predicted_sample = [
        {"actual": round(float(y_test_arr[i])), "predicted": round(float(test_pred[i]))}
        for i in sample_idx
    ]

    error_bands = compute_error_bands(y_test_arr, test_pred)

    return {
        "car_year": CAR_YEAR,
        "dataset_repo": DATASET_REPO,
        "dataset_license": "cc-by-4.0",
        "date_snapshot": diagnostics["date_snapshot"],
        "cleaning_funnel": diagnostics["cleaning_funnel"],
        "data_quality": diagnostics["data_quality"],
        "missing_values": diagnostics["missing_values"],
        "price_summary": price_summary,
        "price_histogram": {
            "cap_usd": hist_cap,
            "overflow_count": overflow_count,
            "bins": price_histogram,
        },
        "price_by_age": price_by_age,
        "price_by_mileage_band": price_by_mileage_band,
        "top_makes": {
            "all": top_makes_all,
            "min_500_listings": top_makes_volume,
            "most_common": most_common_makes,
        },
        "permutation_importance": perm_importance,
        "actual_vs_predicted_sample": actual_vs_predicted_sample,
        "error_bands": error_bands,
        "typical_range_percentiles": {"low": 15, "high": 85, "coverage_pct": 70},
        "sample_car_check": {
            "description": "2021 Toyota Camry SE, 45,000 miles",
            "estimated_price_usd": round(float(sample_car_price)),
            "estimated_price_exact": round(float(sample_car_price), 2),
        },
    }


def predict_sample_car(saved: dict[str, Any]) -> float:
    sample = pd.DataFrame(
        [
            {
                "vin": np.nan,
                "make": "Toyota",
                "model": "Camry",
                "trim": "SE",
                "year": 2021,
                "mileage_miles": 45000,
                "msrp_usd": np.nan,
                "fuel": "Gasoline",
                "transmission": "Automatic",
                "drivetrain": "Front-wheel Drive",
                "body_type": "Sedan",
                "seller_zip": np.nan,
            }
        ]
    )
    engineered = add_features(sample)
    X_ready = saved["preparation"].transform(get_inputs(engineered, saved["typical_msrp"]))
    return float(np.expm1(saved["model"].predict(X_ready))[0])


def main() -> None:
    parser = argparse.ArgumentParser(description="StickerPrice ML Pipeline")
    parser.add_argument("--data-path", type=str, default=None, help="Local parquet/csv path")
    parser.add_argument("--output-dir", type=str, default="ml/artifacts", help="Artifact output directory")
    parser.add_argument("--reuse-model", type=str, default=None, help="Reuse existing model.joblib")
    parser.add_argument("--full-train", action="store_true", help="Train final model from scratch")
    parser.add_argument("--skip-leaderboard", action="store_true", help="Skip 9-model comparison")
    args = parser.parse_args()

    if not args.reuse_model and not args.full_train:
        raise SystemExit("Pass either --reuse-model <path> or --full-train")
    if args.full_train and args.skip_leaderboard:
        raise SystemExit("--full-train cannot be combined with --skip-leaderboard")

    out_dir = Path(args.output_dir)
    out_dir.mkdir(parents=True, exist_ok=True)

    data_path = resolve_data_path(args.data_path)
    data, diagnostics = load_and_clean(data_path)

    print("Engineering 17 features (CAR_YEAR=2026)...", flush=True)
    data = add_features(data)

    # Exact 70/15/15 split with seed 42 (c032)
    train, other = train_test_split(data, test_size=0.30, random_state=SEED)
    validation, test = train_test_split(other, test_size=0.50, random_state=SEED)
    print(f"Split -> Train: {len(train):,} | Val: {len(validation):,} | Test: {len(test):,}", flush=True)

    # Compute options.json from cleaned data
    print("Exporting options.json...", flush=True)
    options = compute_options(data)
    (out_dir / "options.json").write_text(json.dumps(options, separators=(",", ":")))

    # Leaderboard & tuning on TRAIN_ROWS = 200,000 (c040-c057)
    leaderboard: list[dict[str, Any]] = []
    tuning_attempts: list[dict[str, Any]] = []
    best_name = "Unknown"
    best_model_obj = None
    best_val_r2 = -float("inf")

    if not args.skip_leaderboard:
        print(f"\nRunning 9-model comparison on {min(TRAIN_ROWS, len(train)):,} training rows...", flush=True)
        typical_msrp_train = train.groupby("make_model")["msrp_usd"].median()
        train_small = train.sample(min(TRAIN_ROWS, len(train)), random_state=SEED)
        X_train = get_inputs(train_small, typical_msrp_train)
        y_train = np.log1p(train_small["price_usd"])
        X_val = get_inputs(validation, typical_msrp_train)
        y_val = validation["price_usd"]

        prep_cmp = build_preparation()
        X_train_ready = prep_cmp.fit_transform(X_train, y_train)
        X_val_ready = prep_cmp.transform(X_val)

        models = build_models()
        results: dict[str, dict[str, Any]] = {}
        for name, model in models.items():
            t_start = time.time()
            model.fit(X_train_ready, y_train)
            pred = np.expm1(model.predict(X_val_ready))
            scores = get_scores(y_val, pred)
            elapsed = round(time.time() - t_start, 2)
            results[name] = {**scores, "fit_seconds": elapsed}
            print(
                f"  {name:24s} | R2={scores['R2']:.4f} | MAE=${scores['MAE']:,.0f} | RMSE=${scores['RMSE']:,.0f} | {elapsed:.1f}s",
                flush=True,
            )

        sorted_results = sorted(results.items(), key=lambda kv: kv[1]["R2"], reverse=True)
        best_name = sorted_results[0][0]
        best_val_r2 = sorted_results[0][1]["R2"]
        best_model_obj = models[best_name]
        for rank, (name, sc) in enumerate(sorted_results, start=1):
            leaderboard.append(
                {
                    "rank": rank,
                    "model": name,
                    "MAE": round(sc["MAE"], 2),
                    "RMSE": round(sc["RMSE"], 2),
                    "R2": round(sc["R2"], 5),
                    "fit_seconds": sc["fit_seconds"],
                    "is_winner": rank == 1,
                }
            )

        # Tune winning model (c056-c057)
        print(f"\nTuning best model: {best_name} (baseline val R2={best_val_r2:.4f})", flush=True)
        for settings in TUNING_GRID.get(best_name, []):
            t_start = time.time()
            cand = clone(models[best_name]).set_params(**settings)
            cand.fit(X_train_ready, y_train)
            cand_pred = np.expm1(cand.predict(X_val_ready))
            cand_scores = get_scores(y_val, cand_pred)
            improved = cand_scores["R2"] > best_val_r2
            tuning_attempts.append(
                {
                    "model": best_name,
                    "params": settings,
                    "MAE": round(cand_scores["MAE"], 2),
                    "RMSE": round(cand_scores["RMSE"], 2),
                    "R2": round(cand_scores["R2"], 5),
                    "delta_r2": round(cand_scores["R2"] - sorted_results[0][1]["R2"], 5),
                    "selected": improved,
                    "fit_seconds": round(time.time() - t_start, 2),
                }
            )
            print(f"  {settings} -> R2={cand_scores['R2']:.4f} ({'SELECTED' if improved else 'kept prev'})", flush=True)
            if improved:
                best_val_r2 = cand_scores["R2"]
                best_model_obj = cand

    # Final model: either reuse uploaded pickle or fit from scratch
    model_path = out_dir / "model.joblib"
    if args.reuse_model:
        reuse_path = Path(args.reuse_model)
        print(f"\nReusing pre-trained model: {reuse_path}", flush=True)
        saved = joblib.load(reuse_path)
        if reuse_path.resolve() != model_path.resolve():
            import shutil

            shutil.copy2(reuse_path, model_path)
        model_source = "pre-trained (uploaded used_car_price_model.pkl)"
        final_model_name = type(saved["model"]).__name__
        final_model_params = {
            k: v
            for k, v in getattr(saved["model"], "get_params", lambda: {})().items()
            if k in ("num_leaves", "n_estimators", "learning_rate", "max_depth", "min_child_samples")
        }
        final_rows_used = FINAL_ROWS
    else:
        print(f"\nTraining final model ({best_name}) on up to {FINAL_ROWS:,} rows...", flush=True)
        full = pd.concat([train, validation])
        full = full.sample(min(FINAL_ROWS, len(full)), random_state=SEED)
        final_rows_used = int(len(full))
        typical_msrp_full = full.groupby("make_model")["msrp_usd"].median()
        X_full = get_inputs(full, typical_msrp_full)
        y_full = np.log1p(full["price_usd"])
        prep_final = build_preparation()
        X_full_ready = prep_final.fit_transform(X_full, y_full)
        final_model = clone(best_model_obj)
        final_model.fit(X_full_ready, y_full)
        saved = {
            "preparation": prep_final,
            "model": final_model,
            "typical_msrp": typical_msrp_full,
            "features": FEATURES,
        }
        joblib.dump(saved, model_path, compress=3)
        model_source = "trained_from_scratch"
        final_model_name = type(final_model).__name__
        final_model_params = {
            k: v
            for k, v in getattr(final_model, "get_params", lambda: {})().items()
            if k in ("num_leaves", "n_estimators", "learning_rate", "max_depth", "min_child_samples")
        }

    # Evaluate final model on untouched test split (c063-c068)
    print("\nEvaluating final model on untouched test split...", flush=True)
    X_test = get_inputs(test, saved["typical_msrp"])
    X_test_ready = saved["preparation"].transform(X_test)
    y_test = test["price_usd"].to_numpy()
    test_predictions = np.expm1(saved["model"].predict(X_test_ready))
    test_scores = get_scores(y_test, test_predictions)
    print(
        f"FINAL TEST -> R2={test_scores['R2']:.4f} | MAE=${test_scores['MAE']:,.2f} | RMSE=${test_scores['RMSE']:,.2f}",
        flush=True,
    )

    # Permutation importance (c068)
    print("Computing permutation importance (n=3000, repeats=3)...", flush=True)
    n_perm = min(3000, len(test))
    perm = permutation_importance(
        saved["model"],
        X_test_ready[:n_perm],
        np.log1p(y_test[:n_perm]),
        n_repeats=3,
        random_state=SEED,
        n_jobs=-1,
    )
    perm_list = sorted(
        [
            {
                "feature": feat,
                "importance_mean": round(float(mean), 5),
                "importance_std": round(float(std), 5),
            }
            for feat, mean, std in zip(FEATURES, perm.importances_mean, perm.importances_std)
        ],
        key=lambda x: x["importance_mean"],
        reverse=True,
    )

    sample_car_price = predict_sample_car(saved)
    print(f"Sample car (2021 Toyota Camry SE, 45,000 mi): ${sample_car_price:,.2f}", flush=True)

    # Export metrics.json
    metrics = {
        "car_year": CAR_YEAR,
        "dataset_repo": DATASET_REPO,
        "dataset_license": "cc-by-4.0",
        "model_source": model_source,
        "final_model_class": final_model_name,
        "final_model_params": final_model_params,
        "winner": best_name if leaderboard else final_model_name,
        "target_r2": TARGET_R2,
        "target_reached": bool(test_scores["R2"] >= TARGET_R2),
        "test_scores": {
            "MAE": round(test_scores["MAE"], 2),
            "RMSE": round(test_scores["RMSE"], 2),
            "R2": round(test_scores["R2"], 5),
        },
        "best_validation_r2": round(best_val_r2, 5) if leaderboard else None,
        "leaderboard": leaderboard,
        "tuning_attempts": tuning_attempts,
        "split": {
            "train_rows": int(len(train)),
            "validation_rows": int(len(validation)),
            "test_rows": int(len(test)),
            "compare_train_rows": int(min(TRAIN_ROWS, len(train))),
            "final_train_rows": int(final_rows_used),
            "seed": SEED,
        },
        "model_file_size_bytes": int(model_path.stat().st_size),
        "library_versions": get_library_versions(),
        "features": FEATURES,
    }
    (out_dir / "metrics.json").write_text(json.dumps(metrics, indent=2))

    # Export insights.json
    insights = compute_insights(train, test, test_predictions, diagnostics, perm_list, sample_car_price)
    (out_dir / "insights.json").write_text(json.dumps(insights, separators=(",", ":")))

    print("\nArtifacts exported:", flush=True)
    for fname in ("model.joblib", "metrics.json", "insights.json", "options.json"):
        p = out_dir / fname
        print(f"  {p} ({p.stat().st_size / 1024:.1f} KB)", flush=True)


if __name__ == "__main__":
    main()
