"""Single source of truth for Russian (Drom.ru 2007-2025) feature engineering.

Mirrors Russia_Used_Car_Price_Prediction_Drom_Adjusted.ipynb cells c008, c018-c021,
c023, c025, c035, c066, and c067 verbatim so offline evaluation and FastAPI
inference never drift and never cross-contaminate with USA features.
"""

from __future__ import annotations

import warnings
from typing import Any

import numpy as np
import pandas as pd

# Fixed reference advert date for live estimates (c066: mid-2025, never extrapolated)
DEFAULT_LISTING_DATE: str = "2025-06-01"
REFERENCE_LISTING_YEAR: int = 2025

COLUMN_NAMES_RU_TO_EN: dict[str, str] = {
    "Название машины": "name",
    "Год": "year",
    "Ссылка": "link",
    "Дата размещения объявления": "listing_date",
    "Цена": "price",
    "Объем двигателя": "engine_litres",
    "Тип двигателя": "fuel",
    "Мощность": "horsepower",
    "Коробка передач": "transmission",
    "Привод": "drive",
    "Пробег": "mileage_km",
    "Руль": "steering",
    "Поколение": "generation",
    "Рестайлинг": "restyling",
    "Цвет": "color",
    "Комплектация": "trim",
    "Особые отметки": "notes",
    "Тип кузова": "body_type",
    "Метка": "brand",
    "Город": "city",
    "Регион": "region",
}

SAME_CAR_SUBSET: list[str] = [
    "name",
    "year",
    "price",
    "mileage_km",
    "city",
    "color",
    "horsepower",
]

NUMBER_COLUMNS: list[str] = [
    "year",
    "vehicle_age",
    "listing_time",
    "mileage_km",
    "km_per_year",
    "engine_litres",
    "horsepower",
    "generation",
    "restyling",
    "needs_repair",
]

WORD_COLUMNS: list[str] = [
    "brand",
    "name",
    "main_trim",
    "name_year",
    "name_listing_year",
    "fuel",
    "transmission",
    "drive",
    "steering",
    "color",
    "body_type",
    "city",
    "region",
]

FEATURES: list[str] = NUMBER_COLUMNS + WORD_COLUMNS

PARITY_SAMPLE_CAR: dict[str, Any] = {
    "name": "Toyota Camry",
    "brand": "toyota",
    "year": 2018,
    "listing_date": "2025-06-01",
    "mileage_km": 90000,
    "engine_litres": 2.5,
    "horsepower": 181,
    "fuel": "бензин",
    "transmission": "АКПП",
    "drive": "передний",
    "steering": "левый",
    "color": "черный",
    "body_type": "седан",
    "city": "Москва",
    "region": "Москва",
    "trim": np.nan,
    "notes": np.nan,
    "generation": np.nan,
    "restyling": np.nan,
}


def add_features(df: pd.DataFrame) -> pd.DataFrame:
    """Create the exact 23 Russian model features from raw Drom car attributes (c023)."""
    df = df.copy()
    if "listing_date" not in df.columns:
        df["listing_date"] = DEFAULT_LISTING_DATE

    for optional_text in ("trim", "notes"):
        if optional_text not in df.columns:
            df[optional_text] = pd.Series(pd.NA, index=df.index, dtype="string")
        else:
            # Mirror c013: empty strings become missing so main_trim ends in "?"
            s = df[optional_text].astype("string")
            df[optional_text] = s.mask(s.str.strip() == "", pd.NA)

    for optional_num in ("engine_litres", "horsepower", "generation", "restyling"):
        if optional_num not in df.columns:
            df[optional_num] = np.nan

    date = pd.to_datetime(df["listing_date"])
    df["listing_year"] = date.dt.year
    df["listing_time"] = date.dt.year + (date.dt.month - 1) / 12
    df["vehicle_age"] = (df["listing_year"] - df["year"]).clip(lower=0)
    df["km_per_year"] = df["mileage_km"] / (df["vehicle_age"] + 1)
    notes = df["notes"].astype("string")
    df["needs_repair"] = notes.str.contains("ремонт", na=False).astype(int)
    df["main_trim"] = (
        df["name"].astype("string")
        + " "
        + df["trim"].astype("string").str.split("//").str[0].str[:40].fillna("?")
    )
    df["name_year"] = df["name"].astype("string") + " " + df["year"].astype(int).astype(str)
    df["name_listing_year"] = (
        df["name"].astype("string") + " " + df["listing_year"].astype(int).astype(str)
    )
    return df


def get_inputs(df: pd.DataFrame) -> pd.DataFrame:
    """Select the 23 features and fill missing categorical values with 'Unknown' (c035)."""
    X = df[FEATURES].copy()
    X[WORD_COLUMNS] = X[WORD_COLUMNS].astype("string").fillna("Unknown").astype(str)
    return X


def predict_ready_matrix(saved: dict[str, Any], X_ready: np.ndarray) -> np.ndarray:
    """Predict RUB prices from pre-transformed matrix without sklearn feature-name warnings."""
    with warnings.catch_warnings():
        warnings.filterwarnings(
            "ignore",
            message="X does not have valid feature names",
            category=UserWarning,
        )
        log_preds = saved["model"].predict(X_ready)
    return np.asarray(np.expm1(log_preds), dtype=float)


def predict_dataframe(saved: dict[str, Any], df: pd.DataFrame) -> np.ndarray:
    """Run the saved Russian pipeline on raw car rows and return RUB estimates."""
    engineered = add_features(df)
    X = get_inputs(engineered)
    X_ready = saved["preparation"].transform(X)
    return predict_ready_matrix(saved, X_ready)
