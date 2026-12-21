"""Single source of truth for StickerPrice feature engineering.

Mirrors USA_Used_Car_Price_Prediction_Simple.ipynb cells c027, c028, c030,
c040, and c071 verbatim so training and FastAPI inference never drift.
"""

from __future__ import annotations

from typing import Any

import numpy as np
import pandas as pd

CAR_YEAR: int = 2026  # Year in which the listings were collected. Do not change.

NUMBER_COLUMNS: list[str] = [
    "year",
    "vehicle_age",
    "mileage_miles",
    "miles_per_year",
    "msrp_usd",
    "msrp_missing",
]

WORD_COLUMNS: list[str] = [
    "make",
    "model",
    "fuel",
    "transmission",
    "drivetrain",
    "body_type",
    "make_model",
    "model_trim",
    "model_year",
    "vin_start",
    "region",
]

FEATURES: list[str] = NUMBER_COLUMNS + WORD_COLUMNS

TEXT_INPUT_COLUMNS: list[str] = [
    "vin",
    "seller_zip",
    "trim",
    "fuel",
    "transmission",
    "drivetrain",
    "body_type",
    "make",
    "model",
]

VIN_PATTERN: str = r"^[A-HJ-NPR-Z0-9]{17}$"


def clean_words(df: pd.DataFrame) -> pd.DataFrame:
    """Standardize fuel, drivetrain, and transmission labels."""
    df = df.copy()
    for col in ("fuel", "drivetrain", "transmission"):
        if col in df.columns:
            df[col] = df[col].astype("string")
        else:
            df[col] = pd.Series(pd.NA, index=df.index, dtype="string")

    df.loc[df["fuel"].isin(["Gas"]), "fuel"] = "Gasoline"
    for word, name in [
        ("all", "AWD"),
        ("awd", "AWD"),
        ("four", "4WD"),
        ("4wd", "4WD"),
        ("front", "FWD"),
        ("fwd", "FWD"),
        ("rear", "RWD"),
        ("rwd", "RWD"),
    ]:
        found = df["drivetrain"].str.contains(word, case=False, na=False)
        df.loc[found, "drivetrain"] = name

    for word, name in [
        ("auto", "Automatic"),
        ("manual", "Manual"),
        ("cvt", "CVT"),
    ]:
        found = df["transmission"].str.contains(word, case=False, na=False)
        df.loc[found, "transmission"] = name

    return df


def add_features(df: pd.DataFrame) -> pd.DataFrame:
    """Create the exact 17 model features from raw car attributes."""
    df = df.copy()
    for col in TEXT_INPUT_COLUMNS:
        if col in df.columns:
            df[col] = df[col].astype("string")
        else:
            df[col] = pd.Series(pd.NA, index=df.index, dtype="string")

    df = clean_words(df)
    df["vehicle_age"] = (CAR_YEAR - df["year"]).clip(lower=0)
    df["miles_per_year"] = df["mileage_miles"] / (df["vehicle_age"] + 1)
    df["msrp_missing"] = df["msrp_usd"].isnull().astype(int)
    df["make_model"] = df["make"] + " " + df["model"]
    df["model_trim"] = df["make_model"] + " " + df["trim"].fillna("Unknown")
    df["model_year"] = df["make_model"] + " " + df["year"].astype(int).astype(str)
    df["vin_start"] = df["vin"].str[:8]
    df["region"] = df["seller_zip"].str[:3]
    return df


def get_inputs(df: pd.DataFrame, typical_msrp: pd.Series) -> pd.DataFrame:
    """Select the 17 features, fill missing MSRP from train median, cast text."""
    X = df[FEATURES].copy()
    X["msrp_usd"] = X["msrp_usd"].fillna(df["make_model"].map(typical_msrp))
    X[WORD_COLUMNS] = X[WORD_COLUMNS].fillna("Unknown").astype(str)
    return X


def predict_dataframe(saved: dict[str, Any], df: pd.DataFrame) -> np.ndarray:
    """Run the saved pipeline on raw car rows and return USD estimates."""
    engineered = add_features(df)
    X = get_inputs(engineered, saved["typical_msrp"])
    X_ready = saved["preparation"].transform(X)
    return np.expm1(saved["model"].predict(X_ready))
