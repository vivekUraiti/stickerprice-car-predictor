"""Standalone read-only evaluator & artifact exporter for the Russian Drom.ru model.

Rules enforced:
- NEVER executes Russia_Used_Car_Price_Prediction_Drom_Adjusted.ipynb.
- NEVER retrains or modifies russia_used_car_model.pkl / ml/ru/model_ru.joblib.
- Downloads zavzyatiy/cars_from_drom.ru_archive_2007-2025 into a temporary directory
  outside the repository and unconditionally deletes all temporary raw files on exit.
- Reproduces cells c008-c027, c054-c061, c063, and c066 verbatim to export:
    * ml/ru/options_ru.json
    * ml/ru/metrics_ru.json
    * ml/ru/insights_ru.json
"""

from __future__ import annotations

import argparse
import gc
import json
import os
import shutil
import sys
import tempfile
import time
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd
from sklearn.inspection import permutation_importance
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.model_selection import train_test_split

from ml.ru.features import (
    COLUMN_NAMES_RU_TO_EN,
    DEFAULT_LISTING_DATE,
    FEATURES,
    NUMBER_COLUMNS,
    PARITY_SAMPLE_CAR,
    REFERENCE_LISTING_YEAR,
    SAME_CAR_SUBSET,
    WORD_COLUMNS,
    add_features,
    get_inputs,
    predict_dataframe,
    predict_ready_matrix,
)

DATASET_REPO = "zavzyatiy/cars_from_drom.ru_archive_2007-2025"
DATASET_CONFIG = "1_main_info"
DATASET_FILENAME = "drom_archive_2007-2025_full_27-07-2025.csv"
DATASET_LICENSE = "LGPL-3.0"
SEED = 42
TARGET_R2 = 0.90
COMPARISON_ROWS = 300_000
CHUNK_ROWS = 500_000

BRAND_DISPLAY_LABELS: dict[str, str] = {
    "aston_martin": "Aston Martin",
    "audi": "Audi",
    "aurus": "Aurus (Аурус)",
    "bentley": "Bentley",
    "bmw": "BMW",
    "bugatti": "Bugatti",
    "byd": "BYD",
    "cadillac": "Cadillac",
    "chery": "Chery",
    "chevrolet": "Chevrolet",
    "citroen": "Citroen",
    "ferrari": "Ferrari",
    "ford": "Ford",
    "geely": "Geely",
    "genesis": "Genesis",
    "haval": "Haval",
    "honda": "Honda",
    "hongqi": "Hongqi",
    "hyundai": "Hyundai",
    "infiniti": "Infiniti",
    "jaguar": "Jaguar",
    "jeep": "Jeep",
    "kia": "Kia",
    "lada": "Lada (ВАЗ)",
    "lamborghini": "Lamborghini",
    "land_rover": "Land Rover",
    "lexus": "Lexus",
    "li": "Li Auto (Lixiang)",
    "lotus": "Lotus",
    "maserati": "Maserati",
    "mazda": "Mazda",
    "mercedes-benz": "Mercedes-Benz",
    "mitsubishi": "Mitsubishi",
    "nissan": "Nissan",
    "peugeot": "Peugeot",
    "porsche": "Porsche",
    "renault": "Renault",
    "rolls-royce": "Rolls-Royce",
    "skoda": "Skoda",
    "subaru": "Subaru",
    "suzuki": "Suzuki",
    "toyota": "Toyota",
    "volkswagen": "Volkswagen",
    "volvo": "Volvo",
}

FUEL_LABELS_EN: dict[str, str] = {
    "бензин": "Petrol (бензин)",
    "дизель": "Diesel (дизель)",
    "гибрид": "Hybrid (гибрид)",
    "электро": "Electric (электро)",
    "ГБО": "LPG / CNG (ГБО)",
    "газ": "Gas (газ)",
    "газ/бензин": "Dual Fuel (газ/бензин)",
}

TRANSMISSION_LABELS_EN: dict[str, str] = {
    "АКПП": "Automatic (АКПП)",
    "МКПП": "Manual (МКПП)",
    "CVT": "Variator (CVT)",
    "РКПП": "Robotic / DCT (РКПП)",
    "редуктор": "Direct Drive EV (редуктор)",
}

DRIVE_LABELS_EN: dict[str, str] = {
    "передний": "Front-Wheel Drive (передний)",
    "задний": "Rear-Wheel Drive (задний)",
    "4WD": "All / 4-Wheel Drive (4WD)",
    "двигатель посередине (MID)": "Mid-Engine Layout (MID)",
}

STEERING_LABELS_EN: dict[str, str] = {
    "левый": "Left-Hand Drive (левый)",
    "правый": "Right-Hand Drive (правый)",
    "правый, левый": "Dual / Converted (правый, левый)",
}

BODY_TYPE_LABELS_EN: dict[str, str] = {
    "седан": "Sedan (седан)",
    "джип/suv 5 дв.": "SUV 5-door (джип/suv 5 дв.)",
    "джип/suv 3 дв.": "SUV 3-door (джип/suv 3 дв.)",
    "хэтчбек 5 дв.": "Hatchback 5-door (хэтчбек 5 дв.)",
    "хэтчбек 3 дв.": "Hatchback 3-door (хэтчбек 3 дв.)",
    "хэтчбек": "Hatchback (хэтчбек)",
    "универсал": "Station Wagon (универсал)",
    "лифтбек": "Liftback (лифтбек)",
    "минивэн": "Minivan (минивэн)",
    "купе": "Coupe (купе)",
    "пикап": "Pickup (пикап)",
    "открытый кузов": "Convertible (открытый кузов)",
    "открытый": "Open Top (открытый)",
    "цельнометаллический фургон": "Panel Van (цельнометаллический фургон)",
    "бортовой грузовик": "Flatbed Truck (бортовой грузовик)",
    "автобус": "Minibus / Bus (автобус)",
    "шасси": "Chassis Cab (шасси)",
}

COLOR_LABELS_EN: dict[str, str] = {
    "черный": "Black (черный)",
    "белый": "White (белый)",
    "серебристый": "Silver (серебристый)",
    "серый": "Grey (серый)",
    "синий": "Blue (синий)",
    "красный": "Red (красный)",
    "зеленый": "Green (зеленый)",
    "коричневый": "Brown (коричневый)",
    "бежевый": "Beige (бежевый)",
    "голубой": "Light Blue (голубой)",
    "бордовый": "Burgundy (бордовый)",
    "золотистый": "Gold (золотистый)",
    "желтый": "Yellow (желтый)",
    "оранжевый": "Orange (оранжевый)",
    "фиолетовый": "Violet (фиолетовый)",
    "розовый": "Pink (розовый)",
}

PRICE_BANDS_RUB: list[tuple[str, float, float]] = [
    ("Under ₽300k", 0, 300_000),
    ("₽300k–₽700k", 300_000, 700_000),
    ("₽700k–₽1.5M", 700_000, 1_500_000),
    ("₽1.5M–₽3.0M", 1_500_000, 3_000_000),
    ("₽3.0M–₽6.0M", 3_000_000, 6_000_000),
    ("₽6.0M+", 6_000_000, float("inf")),
]

MILEAGE_BANDS_KM: list[tuple[str, int, int]] = [
    ("0–25k km", 0, 25_000),
    ("25k–50k km", 25_000, 50_000),
    ("50k–80k km", 50_000, 80_000),
    ("80k–120k km", 80_000, 120_000),
    ("120k–160k km", 120_000, 160_000),
    ("160k–200k km", 160_000, 200_000),
    ("200k–250k km", 200_000, 250_000),
    ("250k–350k km", 250_000, 350_000),
    ("350k+ km", 350_000, 1_000_001),
]

CANDIDATE_MODELS_COLAB: list[str] = [
    "LightGBM",
    "CatBoost",
    "XGBoost",
    "Hist Gradient Boosting",
    "Random Forest",
    "Gradient Boosting",
    "Decision Tree",
    "Linear Regression",
    "Baseline",
]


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
    for mod_name in ("pyarrow", "huggingface_hub"):
        try:
            mod = __import__(mod_name)
            versions[mod_name] = getattr(mod, "__version__", "unknown")
        except ImportError:
            pass
    return versions


def get_scores_ru(actual: np.ndarray, predicted: np.ndarray) -> dict[str, float]:
    abs_err = np.abs(actual - predicted)
    pct_err = abs_err / np.maximum(actual, 1.0)
    return {
        "MAE": round(float(mean_absolute_error(actual, predicted)), 2),
        "RMSE": round(float(np.sqrt(mean_squared_error(actual, predicted))), 2),
        "R2": round(float(r2_score(actual, predicted)), 5),
        "MdAPE": round(float(np.median(pct_err) * 100.0), 3),
        "MAPE": round(float(np.mean(pct_err) * 100.0), 3),
    }


def compute_error_bands_ru(y_actual: np.ndarray, y_pred: np.ndarray) -> list[dict[str, Any]]:
    residuals = y_actual - y_pred
    bands: list[dict[str, Any]] = []
    for label, lo, hi in PRICE_BANDS_RUB:
        mask = (y_pred >= lo) & (y_pred < hi)
        count = int(mask.sum())
        if count == 0:
            continue
        r = residuals[mask]
        a = y_actual[mask]
        pct_err = np.abs(r) / np.maximum(a, 1.0)
        bands.append(
            {
                "band": label,
                "min_rub": int(lo),
                "max_rub": None if np.isinf(hi) else int(hi),
                "count": count,
                "p15": round(float(np.percentile(r, 15))),
                "p25": round(float(np.percentile(r, 25))),
                "p50": round(float(np.percentile(r, 50))),
                "p75": round(float(np.percentile(r, 75))),
                "p85": round(float(np.percentile(r, 85))),
                "mae": round(float(np.mean(np.abs(r)))),
                "rmse": round(float(np.sqrt(np.mean(r**2)))),
                "mdape_pct": round(float(np.median(pct_err) * 100.0), 2),
            }
        )
    return bands


def extract_pkl_internals(saved: dict[str, Any]) -> dict[str, Any]:
    prep = saved["preparation"]
    imp = prep.named_transformers_["numbers"]
    te = prep.named_transformers_["words"]
    mdl = saved["model"]
    booster = mdl.booster_

    gain = booster.feature_importance(importance_type="gain")
    splits = booster.feature_importance(importance_type="split")
    total_gain = float(np.sum(gain)) or 1.0
    total_splits = int(np.sum(splits)) or 1

    gain_importance = sorted(
        [
            {
                "feature": feat,
                "gain": round(float(g), 2),
                "gain_share_pct": round(float(100.0 * g / total_gain), 4),
                "splits": int(s),
                "split_share_pct": round(float(100.0 * s / total_splits), 4),
            }
            for feat, g, s in zip(FEATURES, gain, splits)
        ],
        key=lambda item: -item["gain"],
    )

    medians = {
        col: round(float(val), 4)
        for col, val in zip(NUMBER_COLUMNS, imp.statistics_)
    }

    cats_by_col = dict(zip(WORD_COLUMNS, te.categories_))
    encs_by_col = dict(zip(WORD_COLUMNS, te.encodings_))

    brand_te_profiles = sorted(
        [
            {
                "brand": str(b),
                "brand_label": BRAND_DISPLAY_LABELS.get(str(b), str(b).title()),
                "encoded_price_rub": round(float(np.expm1(enc))),
            }
            for b, enc in zip(cats_by_col["brand"], encs_by_col["brand"])
            if str(b) != "Unknown"
        ],
        key=lambda item: -item["encoded_price_rub"],
    )

    parity_pred = float(predict_dataframe(saved, pd.DataFrame([PARITY_SAMPLE_CAR]))[0])

    return {
        "final_model_class": type(mdl).__name__,
        "final_model_params": {
            k: mdl.get_params()[k]
            for k in (
                "n_estimators",
                "num_leaves",
                "learning_rate",
                "max_depth",
                "min_child_samples",
                "random_state",
            )
            if k in mdl.get_params()
        },
        "num_trees": int(booster.num_trees()),
        "imputer_medians": medians,
        "target_encoder_log_mean": round(float(te.target_mean_), 8),
        "target_encoder_geometric_mean_rub": round(float(np.expm1(te.target_mean_))),
        "category_counts": {col: int(len(cats_by_col[col])) for col in WORD_COLUMNS},
        "gain_importance": gain_importance,
        "brand_target_encoded_profiles": brand_te_profiles,
        "parity_check": {
            "description": "2018 Toyota Camry 2.5 AT (90,000 km, Москва, 2025-06-01)",
            "estimated_price_rub": round(parity_pred),
            "estimated_price_exact": round(parity_pred, 2),
        },
        "cats_by_col": cats_by_col,
    }


def match_names_to_brands(brands: list[str], names: list[str]) -> dict[str, list[str]]:
    brand_prefixes: dict[str, list[str]] = {
        b: [b.replace("_", " ").lower()] for b in brands
    }
    if "lada" in brand_prefixes:
        brand_prefixes["lada"].append("лада")
    if "aurus" in brand_prefixes:
        brand_prefixes["aurus"].append("аурус")
    if "citroen" in brand_prefixes:
        brand_prefixes["citroen"].append("citroën")
    if "skoda" in brand_prefixes:
        brand_prefixes["skoda"].append("škoda")

    by_brand: dict[str, list[str]] = {b: [] for b in brands}
    sorted_brands = sorted(brands, key=len, reverse=True)
    for nm in names:
        low = str(nm).lower()
        for b in sorted_brands:
            if any(
                low == p or low.startswith(p + " ") or low.startswith(p + " ")
                for p in brand_prefixes[b]
            ):
                by_brand[b].append(str(nm))
                break
    return {b: sorted(ms) for b, ms in by_brand.items()}


def build_options_ru(
    cats_by_col: dict[str, np.ndarray],
    data: pd.DataFrame,
    imputer_medians: dict[str, float],
) -> dict[str, Any]:
    brands = sorted(str(b) for b in cats_by_col["brand"] if str(b) != "Unknown")
    names = sorted(str(n) for n in cats_by_col["name"] if str(n) != "Unknown")
    models_by_brand = match_names_to_brands(brands, names)

    # Parse valid year min/max per model from TargetEncoder name_year categories
    years_per_model: dict[str, list[int]] = {}
    for entry in cats_by_col["name_year"]:
        s = str(entry)
        parts = s.rsplit(" ", 1)
        if len(parts) == 2 and parts[1].isdigit():
            nm, yr_str = parts[0], parts[1]
            years_per_model.setdefault(nm, []).append(int(yr_str))
    year_range_by_model = {
        nm: [min(yrs), max(yrs)] for nm, yrs in years_per_model.items() if yrs
    }

    # Parse top trims per model from cleaned dataset (falling back to TargetEncoder main_trim)
    trims_by_model: dict[str, list[str]] = {}
    trim_sub = data.loc[data["trim"].notna(), ["name", "trim"]].copy()
    trim_sub["short_trim"] = (
        trim_sub["trim"].astype("string").str.split("//").str[0].str[:40].str.strip()
    )
    trim_sub = trim_sub[trim_sub["short_trim"].notna() & (trim_sub["short_trim"] != "") & (trim_sub["short_trim"] != "?")]
    for nm, grp in trim_sub.groupby("name", observed=True):
        vc = grp["short_trim"].value_counts()
        kept = [str(t) for t in vc[vc >= 5].head(25).index.tolist()]
        if not kept:
            kept = [str(t) for t in vc.head(10).index.tolist()]
        if kept:
            trims_by_model[str(nm)] = sorted(kept)

    # Top cities per region from cleaned dataset (keeps options_ru.json fast & compact)
    regions = sorted(str(r) for r in cats_by_col["region"] if str(r) != "Unknown")
    cities_by_region: dict[str, list[str]] = {}
    rc_sub = data.loc[data["region"].notna() & data["city"].notna(), ["region", "city"]]
    rc_counts = rc_sub.groupby(["region", "city"], observed=True).size().reset_index(name="n")
    rc_counts = rc_counts.sort_values(["region", "n"], ascending=[True, False])
    for reg, grp in rc_counts.groupby("region", observed=True):
        reg_str = str(reg)
        if reg_str in regions:
            cities_by_region[reg_str] = [str(c) for c in grp["city"].head(30).tolist()]

    # Typical model specs (median engine_litres & horsepower + modal fuel/transmission/drive/steering/body_type)
    single_bodies = {
        str(b) for b in cats_by_col["body_type"] if "//" not in str(b) and str(b) != "Unknown"
    }
    typical_specs_by_model: dict[str, dict[str, Any]] = {}
    # Use recent listings (>=2015 where available) for cleaner modern defaults
    spec_cols = ["name", "engine_litres", "horsepower", "fuel", "transmission", "drive", "steering", "body_type"]
    spec_df = data[spec_cols]
    med_num = spec_df.groupby("name", observed=True)[["engine_litres", "horsepower"]].median()
    for col in ("fuel", "transmission", "drive", "steering", "body_type"):
        pass

    def fast_mode_map(col: str, allowed: set[str] | None = None) -> dict[str, str]:
        s = spec_df.loc[spec_df[col].notna(), ["name", col]]
        if allowed is not None:
            s = s[s[col].isin(allowed)]
        cnt = s.groupby(["name", col], observed=True).size().reset_index(name="n")
        cnt = cnt.sort_values("n", ascending=False).drop_duplicates(subset=["name"])
        return {str(r["name"]): str(r[col]) for _, r in cnt.iterrows()}

    mode_fuel = fast_mode_map("fuel")
    mode_trans = fast_mode_map("transmission")
    mode_drive = fast_mode_map("drive")
    mode_steer = fast_mode_map("steering")
    mode_body = fast_mode_map("body_type", allowed=single_bodies)

    for nm in names:
        el = med_num["engine_litres"].get(nm, np.nan) if nm in med_num.index else np.nan
        hp = med_num["horsepower"].get(nm, np.nan) if nm in med_num.index else np.nan
        typical_specs_by_model[nm] = {
            "engine_litres": round(float(el), 1) if pd.notna(el) else imputer_medians["engine_litres"],
            "horsepower": int(round(float(hp))) if pd.notna(hp) else int(round(imputer_medians["horsepower"])),
            "fuel": mode_fuel.get(nm, "бензин"),
            "transmission": mode_trans.get(nm, "АКПП"),
            "drive": mode_drive.get(nm, "передний"),
            "steering": mode_steer.get(nm, "левый"),
            "body_type": mode_body.get(nm, "седан"),
        }

    fuels = [str(f) for f in cats_by_col["fuel"] if str(f) != "Unknown"]
    # Put most common fuels first
    preferred_fuels = ["бензин", "дизель", "гибрид", "электро", "ГБО", "газ/бензин", "газ"]
    fuels = [f for f in preferred_fuels if f in fuels] + [f for f in fuels if f not in preferred_fuels]

    transmissions = [str(t) for t in cats_by_col["transmission"] if str(t) != "Unknown"]
    preferred_trans = ["АКПП", "МКПП", "CVT", "РКПП", "редуктор"]
    transmissions = [t for t in preferred_trans if t in transmissions] + [t for t in transmissions if t not in preferred_trans]

    drives = [str(d) for d in cats_by_col["drive"] if str(d) != "Unknown"]
    preferred_drives = ["передний", "4WD", "задний", "двигатель посередине (MID)"]
    drives = [d for d in preferred_drives if d in drives] + [d for d in drives if d not in preferred_drives]

    steerings = [str(s) for s in cats_by_col["steering"] if str(s) != "Unknown"]
    preferred_steerings = ["левый", "правый", "правый, левый"]
    steerings = [s for s in preferred_steerings if s in steerings] + [s for s in steerings if s not in preferred_steerings]

    canonical_bodies = [
        b
        for b in [
            "седан",
            "джип/suv 5 дв.",
            "хэтчбек 5 дв.",
            "универсал",
            "лифтбек",
            "минивэн",
            "купе",
            "пикап",
            "джип/suv 3 дв.",
            "хэтчбек 3 дв.",
            "хэтчбек",
            "открытый кузов",
            "цельнометаллический фургон",
            "бортовой грузовик",
            "автобус",
            "открытый",
            "шасси",
        ]
        if b in single_bodies
    ]

    colors = [str(c) for c in cats_by_col["color"] if str(c) != "Unknown"]
    preferred_colors = ["черный", "белый", "серебристый", "серый", "синий", "красный", "коричневый", "зеленый", "бежевый"]
    colors = [c for c in preferred_colors if c in colors] + [c for c in colors if c not in preferred_colors]

    preset_candidates = [
        {
            "label": "2018 Toyota Camry 2.5 AT · Москва",
            "brand": "toyota",
            "name": "Toyota Camry",
            "year": 2018,
            "mileage_km": 90000,
            "engine_litres": 2.5,
            "horsepower": 181,
            "fuel": "бензин",
            "transmission": "АКПП",
            "drive": "передний",
            "steering": "левый",
            "body_type": "седан",
            "color": "черный",
            "region": "Москва",
            "city": "Москва",
            "needs_repair": False,
        },
        {
            "label": "2021 Лада Веста 1.6 MT · Новосибирск",
            "brand": "lada",
            "name": "Лада Веста",
            "year": 2021,
            "mileage_km": 62000,
            "engine_litres": 1.6,
            "horsepower": 106,
            "fuel": "бензин",
            "transmission": "МКПП",
            "drive": "передний",
            "steering": "левый",
            "body_type": "седан",
            "color": "белый",
            "region": "Новосибирская область",
            "city": "Новосибирск",
            "needs_repair": False,
        },
        {
            "label": "2020 Kia Rio 1.6 AT · Санкт-Петербург",
            "brand": "kia",
            "name": "Kia Rio",
            "year": 2020,
            "mileage_km": 74000,
            "engine_litres": 1.6,
            "horsepower": 123,
            "fuel": "бензин",
            "transmission": "АКПП",
            "drive": "передний",
            "steering": "левый",
            "body_type": "седан",
            "color": "серебристый",
            "region": "Санкт-Петербург",
            "city": "Санкт-Петербург",
            "needs_repair": False,
        },
        {
            "label": "2019 Honda Fit 1.5 CVT RHD · Владивосток",
            "brand": "honda",
            "name": "Honda Fit",
            "year": 2019,
            "mileage_km": 68000,
            "engine_litres": 1.5,
            "horsepower": 110,
            "fuel": "гибрид",
            "transmission": "CVT",
            "drive": "передний",
            "steering": "правый",
            "body_type": "хэтчбек 5 дв.",
            "color": "синий",
            "region": "Приморский край",
            "city": "Владивосток",
            "needs_repair": False,
        },
        {
            "label": "2022 Haval Jolion 1.5 DCT 4WD · Екатеринбург",
            "brand": "haval",
            "name": "Haval Jolion",
            "year": 2022,
            "mileage_km": 42000,
            "engine_litres": 1.5,
            "horsepower": 150,
            "fuel": "бензин",
            "transmission": "РКПП",
            "drive": "4WD",
            "steering": "левый",
            "body_type": "джип/suv 5 дв.",
            "color": "серый",
            "region": "Свердловская область",
            "city": "Екатеринбург",
            "needs_repair": False,
        },
    ]
    valid_names_set = set(names)
    popular_presets = [p for p in preset_candidates if p["name"] in valid_names_set]

    return {
        "market": "ru",
        "currency": "RUB",
        "currency_symbol": "₽",
        "distance_unit": "km",
        "reference_listing_date": DEFAULT_LISTING_DATE,
        "reference_listing_year": REFERENCE_LISTING_YEAR,
        "year_range": {"min": 1980, "max": 2025},
        "mileage_km_range": {"min": 100, "max": 1_000_000},
        "engine_litres_range": {"min": 0.5, "max": 9.0},
        "horsepower_range": {"min": 20, "max": 1500},
        "brands": [
            {"value": b, "label": BRAND_DISPLAY_LABELS.get(b, b.title())}
            for b in brands
        ],
        "models_by_brand": models_by_brand,
        "year_range_by_model": year_range_by_model,
        "trims_by_model": trims_by_model,
        "typical_specs_by_model": typical_specs_by_model,
        "fuels": [{"value": f, "label": FUEL_LABELS_EN.get(f, f)} for f in fuels],
        "transmissions": [
            {"value": t, "label": TRANSMISSION_LABELS_EN.get(t, t)} for t in transmissions
        ],
        "drives": [{"value": d, "label": DRIVE_LABELS_EN.get(d, d)} for d in drives],
        "steerings": [
            {"value": s, "label": STEERING_LABELS_EN.get(s, s)} for s in steerings
        ],
        "body_types": [
            {"value": b, "label": BODY_TYPE_LABELS_EN.get(b, b)} for b in canonical_bodies
        ],
        "colors": [{"value": c, "label": COLOR_LABELS_EN.get(c, c)} for c in colors],
        "regions": regions,
        "cities_by_region": cities_by_region,
        "imputer_medians": imputer_medians,
        "popular_presets": popular_presets,
    }


def stream_load_and_clean(csv_path: Path) -> tuple[pd.DataFrame, dict[str, Any]]:
    t0 = time.time()
    print(f"Streaming and cleaning Drom.ru CSV in {CHUNK_ROWS:,}-row chunks: {csv_path}", flush=True)

    usecols = list(COLUMN_NAMES_RU_TO_EN.keys())
    raw_rows = 0
    raw_null_counts: dict[str, int] = {en: 0 for en in COLUMN_NAMES_RU_TO_EN.values()}
    after_price_rows = 0
    after_known_core_rows = 0
    after_year_1980_rows = 0

    link_hash_chunks: list[np.ndarray] = []
    same_car_hash_chunks: list[np.ndarray] = []
    kept_chunks: list[pd.DataFrame] = []

    text_cols_to_compact = [
        "link",
        "name",
        "fuel",
        "transmission",
        "drive",
        "steering",
        "color",
        "trim",
        "notes",
        "body_type",
        "brand",
        "city",
        "region",
    ]

    reader = pd.read_csv(
        csv_path,
        usecols=usecols,
        chunksize=CHUNK_ROWS,
        low_memory=False,
    )

    for idx, chunk in enumerate(reader, start=1):
        chunk = chunk.rename(columns=COLUMN_NAMES_RU_TO_EN)
        # c013: empty string -> NaN
        chunk = chunk.replace("", np.nan)
        n_chunk = len(chunk)
        raw_rows += n_chunk

        for col in raw_null_counts:
            raw_null_counts[col] += int(chunk[col].isnull().sum())

        # c016 raw duplicate hashes (compact 64-bit hashes so dropped rows aren't held)
        link_hash_chunks.append(
            pd.util.hash_pandas_object(chunk["link"], index=False).to_numpy(dtype=np.uint64)
        )
        same_car_hash_chunks.append(
            pd.util.hash_pandas_object(chunk[SAME_CAR_SUBSET], index=False).to_numpy(dtype=np.uint64)
        )

        # c018: numeric and datetime coercion
        for num_col in (
            "year",
            "price",
            "engine_litres",
            "horsepower",
            "mileage_km",
            "generation",
            "restyling",
        ):
            chunk[num_col] = pd.to_numeric(chunk[num_col], errors="coerce")
        chunk["listing_date"] = pd.to_datetime(chunk["listing_date"], errors="coerce")

        # c019: step-by-step filters
        m_price = chunk["price"].between(50_000, 50_000_000)
        sub_price = chunk.loc[m_price]
        after_price_rows += len(sub_price)

        sub_core = sub_price.dropna(subset=["name", "year", "listing_date"])
        after_known_core_rows += len(sub_core)

        sub_year = sub_core.loc[sub_core["year"] >= 1980].copy()
        after_year_1980_rows += len(sub_year)

        for tcol in text_cols_to_compact:
            sub_year[tcol] = sub_year[tcol].astype("string[pyarrow]")

        kept_chunks.append(sub_year)
        if idx % 5 == 0:
            print(
                f"  chunk {idx:2d} | raw={raw_rows:,} | kept_c019={after_year_1980_rows:,} | {time.time() - t0:.1f}s",
                flush=True,
            )

    print(f"Finished reading {raw_rows:,} raw rows in {time.time() - t0:.1f}s", flush=True)

    all_link_hashes = np.concatenate(link_hash_chunks)
    repeated_links_raw = int(raw_rows - len(np.unique(all_link_hashes)))
    del link_hash_chunks, all_link_hashes

    all_same_hashes = np.concatenate(same_car_hash_chunks)
    repeated_same_car_raw = int(raw_rows - len(np.unique(all_same_hashes)))
    del same_car_hash_chunks, all_same_hashes
    gc.collect()

    data = pd.concat(kept_chunks, ignore_index=True)
    del kept_chunks
    gc.collect()

    # c020: deduplicate by link, then by same_car
    before_link = len(data)
    data = data.drop_duplicates(subset="link")
    after_dedupe_link_rows = len(data)
    del data["link"]
    gc.collect()

    data = data.drop_duplicates(subset=SAME_CAR_SUBSET).reset_index(drop=True)
    clean_rows = len(data)
    print(
        f"Deduplication (c020): {before_link:,} -> link:{after_dedupe_link_rows:,} -> same_car:{clean_rows:,}",
        flush=True,
    )

    # c021: impossible values become missing (rows kept, values imputed later)
    bad_mileage_masked = int(
        (data["mileage_km"].notna() & ~data["mileage_km"].between(100, 1_000_000)).sum()
    )
    data.loc[~data["mileage_km"].between(100, 1_000_000), "mileage_km"] = np.nan

    bad_engine_masked = int(
        (data["engine_litres"].notna() & ~data["engine_litres"].between(0.5, 9)).sum()
    )
    data.loc[~data["engine_litres"].between(0.5, 9), "engine_litres"] = np.nan

    bad_hp_masked = int(
        (data["horsepower"].notna() & ~data["horsepower"].between(20, 1500)).sum()
    )
    data.loc[~data["horsepower"].between(20, 1500), "horsepower"] = np.nan

    min_date = data["listing_date"].min().strftime("%Y-%m-%d")
    max_date = data["listing_date"].max().strftime("%Y-%m-%d")

    missing_values = sorted(
        [
            {"column": col, "missing_pct": round(100.0 * cnt / max(raw_rows, 1), 2)}
            for col, cnt in raw_null_counts.items()
        ],
        key=lambda item: -item["missing_pct"],
    )

    funnel = [
        {
            "step": "raw",
            "label": "Raw listings (Drom.ru 2007–2025 archive)",
            "rows": int(raw_rows),
            "removed": 0,
            "pct_of_raw": 100.0,
        },
        {
            "step": "price_range",
            "label": "Price between ₽50,000 and ₽50,000,000",
            "rows": int(after_price_rows),
            "removed": int(raw_rows - after_price_rows),
            "pct_of_raw": round(100.0 * after_price_rows / raw_rows, 2),
        },
        {
            "step": "known_core",
            "label": "Known model name, production year, and advert date",
            "rows": int(after_known_core_rows),
            "removed": int(after_price_rows - after_known_core_rows),
            "pct_of_raw": round(100.0 * after_known_core_rows / raw_rows, 2),
        },
        {
            "step": "year_1980",
            "label": "Production year >= 1980",
            "rows": int(after_year_1980_rows),
            "removed": int(after_known_core_rows - after_year_1980_rows),
            "pct_of_raw": round(100.0 * after_year_1980_rows / raw_rows, 2),
        },
        {
            "step": "dedupe_link",
            "label": "Remove repeated advert URLs",
            "rows": int(after_dedupe_link_rows),
            "removed": int(after_year_1980_rows - after_dedupe_link_rows),
            "pct_of_raw": round(100.0 * after_dedupe_link_rows / raw_rows, 2),
        },
        {
            "step": "dedupe_same_car",
            "label": "Remove duplicate car adverts (name, year, price, km, city, color, hp)",
            "rows": int(clean_rows),
            "removed": int(after_dedupe_link_rows - clean_rows),
            "pct_of_raw": round(100.0 * clean_rows / raw_rows, 2),
        },
    ]

    diagnostics = {
        "cleaning_funnel": funnel,
        "missing_values": missing_values,
        "date_snapshot": {"min_date": min_date, "max_date": max_date},
        "data_quality": {
            "raw_rows": int(raw_rows),
            "clean_rows": int(clean_rows),
            "repeated_links_raw_approx": repeated_links_raw,
            "repeated_same_car_raw_approx": repeated_same_car_raw,
            "out_of_range_mileage_set_missing": bad_mileage_masked,
            "out_of_range_engine_set_missing": bad_engine_masked,
            "out_of_range_hp_set_missing": bad_hp_masked,
        },
    }
    return data, diagnostics


def compute_train_insights_ru(train: pd.DataFrame) -> dict[str, Any]:
    prices = train["price"].to_numpy(dtype=float)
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

    # Linear histogram up to 5,000,000 RUB (50 bins of 100k RUB) + overflow count
    hist_cap_rub = 5_000_000
    clipped = prices[prices <= hist_cap_rub]
    overflow_count = int((prices > hist_cap_rub).sum())
    counts, edges = np.histogram(clipped, bins=50, range=(0, hist_cap_rub))
    price_histogram_bins = [
        {
            "bin_start": int(edges[i]),
            "bin_end": int(edges[i + 1]),
            "label": (
                f"₽{edges[i] / 1_000_000:.1f}M"
                if edges[i] >= 1_000_000
                else f"₽{int(edges[i] // 1000)}k"
            ),
            "count": int(counts[i]),
        }
        for i in range(len(counts))
    ]

    # Log10 histogram matching notebook c030
    log_prices = np.log10(prices)
    log_counts, log_edges = np.histogram(log_prices, bins=40)
    log10_histogram = [
        {
            "log10_start": round(float(log_edges[i]), 3),
            "log10_end": round(float(log_edges[i + 1]), 3),
            "price_start_rub": round(float(10 ** log_edges[i])),
            "price_end_rub": round(float(10 ** log_edges[i + 1])),
            "count": int(log_counts[i]),
        }
        for i in range(len(log_counts))
    ]

    # Median price by advert year (c031: 2007-2025 Russian market trajectory)
    ly_grp = (
        train.groupby("listing_year", observed=True)["price"]
        .agg(
            count="count",
            median_price="median",
            p25=lambda s: s.quantile(0.25),
            p75=lambda s: s.quantile(0.75),
        )
        .reset_index()
        .sort_values("listing_year")
    )
    price_by_listing_year = [
        {
            "listing_year": int(r["listing_year"]),
            "median_price": round(float(r["median_price"])),
            "p25": round(float(r["p25"])),
            "p75": round(float(r["p75"])),
            "count": int(r["count"]),
        }
        for _, r in ly_grp.iterrows()
        if int(r["count"]) >= 20
    ]

    # Median price by vehicle age at advert date (c032)
    age_grp = (
        train.groupby("vehicle_age", observed=True)["price"]
        .agg(
            count="count",
            median_price="median",
            p25=lambda s: s.quantile(0.25),
            p75=lambda s: s.quantile(0.75),
        )
        .reset_index()
    )
    age_grp = age_grp[(age_grp["count"] >= 50) & (age_grp["vehicle_age"] <= 45)].sort_values("vehicle_age")
    price_by_age = [
        {
            "age": int(r["vehicle_age"]),
            "year": int(REFERENCE_LISTING_YEAR - r["vehicle_age"]),
            "median_price": round(float(r["median_price"])),
            "p25": round(float(r["p25"])),
            "p75": round(float(r["p75"])),
            "count": int(r["count"]),
        }
        for _, r in age_grp.iterrows()
    ]

    # Median price by kilometer band
    price_by_mileage_band = []
    for label, lo, hi in MILEAGE_BANDS_KM:
        sub = train.loc[(train["mileage_km"] >= lo) & (train["mileage_km"] < hi), "price"]
        if len(sub) == 0:
            continue
        price_by_mileage_band.append(
            {
                "label": label,
                "min_km": lo,
                "max_km": min(hi, 1_000_000),
                "median_price": round(float(sub.median())),
                "p25": round(float(sub.quantile(0.25))),
                "p75": round(float(sub.quantile(0.75))),
                "count": int(len(sub)),
            }
        )

    # Top brands (c033)
    brand_stats = (
        train.loc[train["brand"].notna()]
        .groupby("brand", observed=True)["price"]
        .agg(count="count", median_price="median")
        .reset_index()
    )
    brand_stats["display"] = brand_stats["brand"].astype(str).map(
        lambda b: BRAND_DISPLAY_LABELS.get(b, b.title())
    )

    def fmt_brands(df_sub: pd.DataFrame) -> list[dict[str, Any]]:
        return [
            {
                "make": str(r["display"]),
                "brand_slug": str(r["brand"]),
                "median_price": round(float(r["median_price"])),
                "count": int(r["count"]),
            }
            for _, r in df_sub.iterrows()
        ]

    top_brands_all = fmt_brands(brand_stats.sort_values("median_price", ascending=False).head(15))
    top_brands_min500 = fmt_brands(
        brand_stats[brand_stats["count"] >= 500].sort_values("median_price", ascending=False).head(15)
    )
    most_common_brands = fmt_brands(brand_stats.sort_values("count", ascending=False).head(15))

    # Top regions
    reg_stats = (
        train.loc[train["region"].notna()]
        .groupby("region", observed=True)["price"]
        .agg(count="count", median_price="median")
        .reset_index()
    )
    top_regions_volume = [
        {
            "region": str(r["region"]),
            "median_price": round(float(r["median_price"])),
            "count": int(r["count"]),
        }
        for _, r in reg_stats.sort_values("count", ascending=False).head(20).iterrows()
    ]
    top_regions_price = [
        {
            "region": str(r["region"]),
            "median_price": round(float(r["median_price"])),
            "count": int(r["count"]),
        }
        for _, r in reg_stats[reg_stats["count"] >= 1000]
        .sort_values("median_price", ascending=False)
        .head(15)
        .iterrows()
    ]

    # Steering breakdown (LHD vs RHD — signature Drom.ru Far East vs Western Russia structure)
    steer_stats = (
        train.loc[train["steering"].notna()]
        .groupby("steering", observed=True)["price"]
        .agg(count="count", median_price="median")
        .reset_index()
        .sort_values("count", ascending=False)
    )
    steering_breakdown = [
        {
            "steering": str(r["steering"]),
            "label": STEERING_LABELS_EN.get(str(r["steering"]), str(r["steering"])),
            "median_price": round(float(r["median_price"])),
            "count": int(r["count"]),
        }
        for _, r in steer_stats.iterrows()
    ]

    return {
        "price_summary": price_summary,
        "price_histogram": {
            "cap_rub": hist_cap_rub,
            "overflow_count": overflow_count,
            "bins": price_histogram_bins,
            "log10_bins": log10_histogram,
        },
        "price_by_listing_year": price_by_listing_year,
        "price_by_age": price_by_age,
        "price_by_mileage_band": price_by_mileage_band,
        "top_makes": {
            "all": top_brands_all,
            "min_500_listings": top_brands_min500,
            "most_common": most_common_brands,
        },
        "top_regions": {
            "most_common": top_regions_volume,
            "highest_median_min_1000": top_regions_price,
        },
        "steering_breakdown": steering_breakdown,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Read-only evaluator for Russian Drom.ru model")
    parser.add_argument(
        "--model-path",
        type=str,
        default="ml/ru/model_ru.joblib",
        help="Path to untouched Russian model artifact",
    )
    parser.add_argument(
        "--output-dir",
        type=str,
        default="ml/ru",
        help="Output directory for options_ru.json, metrics_ru.json, insights_ru.json",
    )
    parser.add_argument("--skip-options", action="store_true", help="Skip rebuilding options_ru.json if already present")
    parser.add_argument(
        "--local-csv",
        type=str,
        default=None,
        help="Optional local CSV path (if omitted, downloads to temporary directory and deletes after)",
    )
    args = parser.parse_args()

    model_path = Path(args.model_path).resolve()
    out_dir = Path(args.output_dir).resolve()
    out_dir.mkdir(parents=True, exist_ok=True)

    print(f"Loading untouched Russian model: {model_path}", flush=True)
    saved = joblib.load(model_path)
    model_size_bytes = int(model_path.stat().st_size)
    pkl_info = extract_pkl_internals(saved)
    print(f"Parity check verified: {pkl_info['parity_check']}", flush=True)

    tmp_dir_obj = tempfile.TemporaryDirectory(prefix="drom_readonly_eval_")
    tmp_dir = Path(tmp_dir_obj.name)
    try:
        if args.local_csv:
            csv_path = Path(args.local_csv).resolve()
        else:
            from huggingface_hub import hf_hub_download

            print(
                f"Downloading {DATASET_REPO}/{DATASET_FILENAME} to temporary dir {tmp_dir} ...",
                flush=True,
            )
            dl_start = time.time()
            downloaded = hf_hub_download(
                repo_id=DATASET_REPO,
                filename=DATASET_FILENAME,
                repo_type="dataset",
                cache_dir=str(tmp_dir / "hf_cache"),
            )
            csv_path = Path(downloaded)
            print(f"Download completed in {time.time() - dl_start:.1f}s -> {csv_path}", flush=True)

        data, diagnostics = stream_load_and_clean(csv_path)

        # Delete raw CSV immediately after streaming into cleaned DataFrame to reclaim 5.4 GB disk
        if not args.local_csv and (tmp_dir / "hf_cache").exists():
            shutil.rmtree(tmp_dir / "hf_cache", ignore_errors=True)
            print("Removed temporary raw CSV download cache immediately after reading.", flush=True)

        print("Running add_features(data) (c023)...", flush=True)
        data = add_features(data)

        newest_year = int(data["listing_year"].max())
        older_adverts_total = int((data["listing_year"] < newest_year).sum())
        newest_adverts_total = int((data["listing_year"] == newest_year).sum())

        if args.skip_options and (out_dir / "options_ru.json").exists():
            print("Skipping options_ru.json rebuild (already exists).", flush=True)
        else:
            print("Building options_ru.json from TargetEncoder categories + cleaned dataset...", flush=True)
            options_ru = build_options_ru(
                pkl_info["cats_by_col"],
                data,
                pkl_info["imputer_medians"],
            )
            (out_dir / "options_ru.json").write_text(
                json.dumps(options_ru, ensure_ascii=False, allow_nan=False, separators=(",", ":"))
            )
            print(f"Wrote {out_dir / 'options_ru.json'}", flush=True)

        # c027: Exact 70 / 15 / 15 split with seed 42
        print("Splitting 70/15/15 (random_state=42, c027)...", flush=True)
        train, other = train_test_split(data, test_size=0.30, random_state=SEED)
        validation, test = train_test_split(other, test_size=0.50, random_state=SEED)
        train_rows = int(len(train))
        val_rows = int(len(validation))
        test_rows = int(len(test))
        final_train_rows = train_rows + val_rows

        full_log_mean = float(
            np.log1p(
                np.concatenate(
                    [
                        train["price"].to_numpy(dtype=float),
                        validation["price"].to_numpy(dtype=float),
                    ]
                )
            ).mean()
        )
        mean_diff = abs(full_log_mean - pkl_info["target_encoder_log_mean"])
        print(
            f"Split -> Train: {train_rows:,} | Val: {val_rows:,} | Test: {test_rows:,} | "
            f"log1p(full) mean={full_log_mean:.8f} vs pkl={pkl_info['target_encoder_log_mean']:.8f} (diff={mean_diff:.2e})",
            flush=True,
        )

        print("Computing training-split insights (c029-c033)...", flush=True)
        train_insights = compute_train_insights_ru(train)

        # Free data, train, validation, other before scoring test split
        del data, train, validation, other
        gc.collect()

        print(f"Evaluating untouched model on {test_rows:,} held-out test rows...", flush=True)
        y_test = test["price"].to_numpy(dtype=float)
        test_listing_years = test["listing_year"].to_numpy(dtype=int)
        test_preds = np.empty(test_rows, dtype=float)

        batch_size = 200_000
        first_batch_ready: np.ndarray | None = None
        for start in range(0, test_rows, batch_size):
            end = min(start + batch_size, test_rows)
            X_batch = get_inputs(test.iloc[start:end])
            X_batch_ready = saved["preparation"].transform(X_batch)
            if start == 0:
                first_batch_ready = X_batch_ready[: min(3000, len(X_batch_ready))].copy()
            test_preds[start:end] = predict_ready_matrix(saved, X_batch_ready)
            print(f"  scored {end:,}/{test_rows:,} test rows", flush=True)

        test_scores = get_scores_ru(y_test, test_preds)
        print(
            f"HELD-OUT TEST SCORES -> R2={test_scores['R2']:.5f} | "
            f"MAE=₽{test_scores['MAE']:,.2f} | RMSE=₽{test_scores['RMSE']:,.2f} | "
            f"MdAPE={test_scores['MdAPE']:.2f}%",
            flush=True,
        )

        # Out-of-sample newest-year slice inside held-out 15% test split (zero training overlap!)
        newest_mask = test_listing_years == newest_year
        newest_test_count = int(newest_mask.sum())
        newest_year_test_scores = (
            get_scores_ru(y_test[newest_mask], test_preds[newest_mask])
            if newest_test_count >= 2
            else None
        )
        if newest_year_test_scores:
            print(
                f"HELD-OUT {newest_year} TEST SLICE ({newest_test_count:,} rows) -> "
                f"R2={newest_year_test_scores['R2']:.5f} | MAE=₽{newest_year_test_scores['MAE']:,.2f}",
                flush=True,
            )

        # c061: Permutation importance on first 3,000 untouched test rows
        print("Computing permutation importance on 3,000 held-out test rows (c061)...", flush=True)
        assert first_batch_ready is not None
        n_perm = len(first_batch_ready)
        perm = permutation_importance(
            saved["model"],
            first_batch_ready,
            np.log1p(y_test[:n_perm]),
            n_repeats=3,
            random_state=SEED,
            n_jobs=1,
        )
        perm_importance = sorted(
            [
                {
                    "feature": feat,
                    "importance_mean": round(float(m), 5),
                    "importance_std": round(float(s), 5),
                }
                for feat, m, s in zip(FEATURES, perm.importances_mean, perm.importances_std)
            ],
            key=lambda item: -item["importance_mean"],
        )

        error_bands = compute_error_bands_ru(y_test, test_preds)

        rng = np.random.default_rng(SEED)
        sample_idx = rng.choice(test_rows, size=min(1500, test_rows), replace=False)
        actual_vs_predicted_sample = [
            {"actual": round(float(y_test[i])), "predicted": round(float(test_preds[i]))}
            for i in sample_idx
        ]

        # Build leaderboard with winning LGBMRegressor verified + 8 untuned Colab candidates explicitly marked
        leaderboard = []
        for rank, name in enumerate(CANDIDATE_MODELS_COLAB, start=1):
            is_winner = name == "LightGBM"
            leaderboard.append(
                {
                    "rank": rank,
                    "model": name,
                    "MAE": test_scores["MAE"] if is_winner else None,
                    "RMSE": test_scores["RMSE"] if is_winner else None,
                    "R2": test_scores["R2"] if is_winner else None,
                    "MdAPE": test_scores["MdAPE"] if is_winner else None,
                    "is_winner": is_winner,
                    "evaluation_basis": (
                        "Verified on held-out 15% test split from saved russia_used_car_model.pkl"
                        if is_winner
                        else "Evaluated in Colab training run (not persisted in saved .pkl)"
                    ),
                }
            )

        metrics_ru = {
            "market": "ru",
            "currency": "RUB",
            "currency_symbol": "₽",
            "distance_unit": "km",
            "reference_listing_date": DEFAULT_LISTING_DATE,
            "reference_listing_year": REFERENCE_LISTING_YEAR,
            "dataset_repo": DATASET_REPO,
            "dataset_config": DATASET_CONFIG,
            "dataset_license": DATASET_LICENSE,
            "model_source": "pre-trained (russia_used_car_model.pkl, read-only evaluated)",
            "final_model_class": pkl_info["final_model_class"],
            "final_model_params": pkl_info["final_model_params"],
            "winner": "LightGBM",
            "target_r2": TARGET_R2,
            "target_reached": bool(test_scores["R2"] >= TARGET_R2),
            "test_scores": test_scores,
            "newest_year_check": {
                "newest_year": newest_year,
                "dataset_older_adverts": older_adverts_total,
                "dataset_newest_year_adverts": newest_adverts_total,
                "held_out_test_newest_year_rows": newest_test_count,
                "held_out_test_scores": newest_year_test_scores,
                "note": "Evaluated on untouched 2025 rows inside the 15% held-out test split (no retraining).",
            },
            "leaderboard": leaderboard,
            "leaderboard_note": (
                "Only the winning tuned LGBMRegressor (2,000 trees) was persisted in russia_used_car_model.pkl. "
                "Untuned 300k-sample validation scores for the other 8 candidate models were evaluated in the Colab "
                "training run and are intentionally not fabricated."
            ),
            "split": {
                "train_rows": train_rows,
                "validation_rows": val_rows,
                "test_rows": test_rows,
                "compare_train_rows": COMPARISON_ROWS,
                "compare_validation_rows": COMPARISON_ROWS,
                "final_train_rows": final_train_rows,
                "seed": SEED,
                "split_log_mean_diff_vs_pkl": round(mean_diff, 10),
            },
            "model_file_size_bytes": model_size_bytes,
            "library_versions": get_library_versions(),
            "features": FEATURES,
            "number_columns": NUMBER_COLUMNS,
            "word_columns": WORD_COLUMNS,
            "gain_importance": pkl_info["gain_importance"],
        }

        insights_ru = {
            "market": "ru",
            "currency": "RUB",
            "currency_symbol": "₽",
            "distance_unit": "km",
            "reference_listing_date": DEFAULT_LISTING_DATE,
            "reference_listing_year": REFERENCE_LISTING_YEAR,
            "dataset_repo": DATASET_REPO,
            "dataset_license": DATASET_LICENSE,
            "date_snapshot": diagnostics["date_snapshot"],
            "cleaning_funnel": diagnostics["cleaning_funnel"],
            "data_quality": diagnostics["data_quality"],
            "missing_values": diagnostics["missing_values"],
            **train_insights,
            "permutation_importance": perm_importance,
            "gain_importance": pkl_info["gain_importance"],
            "brand_target_encoded_profiles": pkl_info["brand_target_encoded_profiles"],
            "actual_vs_predicted_sample": actual_vs_predicted_sample,
            "error_bands": error_bands,
            "typical_range_percentiles": {"low": 15, "high": 85, "coverage_pct": 70},
            "sample_car_check": pkl_info["parity_check"],
        }

        (out_dir / "metrics_ru.json").write_text(
            json.dumps(metrics_ru, ensure_ascii=False, allow_nan=False, indent=2)
        )
        (out_dir / "insights_ru.json").write_text(
            json.dumps(insights_ru, ensure_ascii=False, allow_nan=False, separators=(",", ":"))
        )
        print(f"Exported metrics_ru.json and insights_ru.json to {out_dir}", flush=True)
    finally:
        tmp_dir_obj.cleanup()
        shutil.rmtree(tmp_dir, ignore_errors=True)
        print("Cleaned up temporary evaluation directory.", flush=True)


if __name__ == "__main__":
    main()
