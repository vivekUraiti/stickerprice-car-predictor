"""Parity tests proving FastAPI predictions == notebook pipeline predictions for BOTH USA and Russia."""

from __future__ import annotations

from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from fastapi.testclient import TestClient

from api.app.main import app
from ml.features import add_features as add_us_features
from ml.features import get_inputs as get_us_inputs
from ml.ru.features import PARITY_SAMPLE_CAR
from ml.ru.features import add_features as add_ru_features
from ml.ru.features import get_inputs as get_ru_inputs
from ml.ru.features import predict_ready_matrix

REPO_ROOT = Path(__file__).resolve().parents[2]
US_MODEL_PATH = REPO_ROOT / "ml" / "us" / "model_us.joblib"
RU_MODEL_PATH = REPO_ROOT / "ml" / "ru" / "model_ru.joblib"


def test_usa_sample_camry_parity_with_notebook_pipeline() -> None:
    """USA: 2021 Toyota Camry SE, 45,000 miles -> $21,341 exact parity."""
    saved = joblib.load(US_MODEL_PATH)
    notebook_row = pd.DataFrame(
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
    for col in ("vin", "seller_zip", "trim"):
        notebook_row[col] = notebook_row[col].astype("string")
    notebook_row = add_us_features(notebook_row)
    notebook_ready = saved["preparation"].transform(
        get_us_inputs(notebook_row, saved["typical_msrp"])
    )
    notebook_price = float(np.expm1(saved["model"].predict(notebook_ready))[0])

    payload = {
        "make": "Toyota",
        "model": "Camry",
        "trim": "SE",
        "year": 2021,
        "mileage_miles": 45000,
        "fuel": "Gasoline",
        "transmission": "Automatic",
        "drivetrain": "Front-wheel Drive",
        "body_type": "Sedan",
    }

    with TestClient(app) as client:
        for endpoint in ("/predict", "/api/us/predict"):
            resp = client.post(endpoint, json=payload)
            assert resp.status_code == 200, resp.text
            data = resp.json()
            assert data["market"] == "us"
            assert data["currency"] == "USD"
            assert abs(data["estimated_price_exact"] - notebook_price) < 0.02
            assert data["estimated_price_usd"] == 21341
            assert data["range_low_usd"] <= data["estimated_price_usd"] <= data["range_high_usd"]
            assert data["car_year"] == 2026


def test_russia_sample_camry_parity_with_notebook_pipeline() -> None:
    """Russia: 2018 Toyota Camry, 90,000 km, 2.5 L, 181 hp, Москва -> 2,403,260 RUB exact parity."""
    saved = joblib.load(RU_MODEL_PATH)
    notebook_row = add_ru_features(pd.DataFrame([PARITY_SAMPLE_CAR]))
    notebook_ready = saved["preparation"].transform(get_ru_inputs(notebook_row))
    notebook_price = float(predict_ready_matrix(saved, notebook_ready)[0])

    with TestClient(app) as client:
        resp = client.post(
            "/api/ru/predict",
            json={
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
                "color": "черный",
                "body_type": "седан",
                "city": "Москва",
                "region": "Москва",
                "needs_repair": False,
            },
        )
        assert resp.status_code == 200, resp.text
        data = resp.json()

    assert data["market"] == "ru"
    assert data["currency"] == "RUB"
    assert data["distance_unit"] == "km"
    assert data["reference_listing_date"] == "2025-06-01"
    assert abs(data["estimated_price_exact"] - notebook_price) < 0.02
    assert data["estimated_price_rub"] == 2403260
    assert data["range_low_rub"] <= data["estimated_price_rub"] <= data["range_high_rub"]
