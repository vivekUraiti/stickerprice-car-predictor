"""Parity test proving API prediction == notebook pipeline prediction."""

from __future__ import annotations

from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from fastapi.testclient import TestClient

from api.app.main import app
from ml.features import add_features, get_inputs

ARTIFACT_PATH = Path(__file__).resolve().parents[2] / "ml" / "artifacts" / "model.joblib"


def test_sample_camry_parity_with_notebook_pipeline() -> None:
    """2021 Toyota Camry SE, 45,000 miles must match notebook pipeline exactly."""
    saved = joblib.load(ARTIFACT_PATH)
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
    notebook_row = add_features(notebook_row)
    notebook_ready = saved["preparation"].transform(
        get_inputs(notebook_row, saved["typical_msrp"])
    )
    notebook_price = float(np.expm1(saved["model"].predict(notebook_ready))[0])

    with TestClient(app) as client:
        resp = client.post(
            "/predict",
            json={
                "make": "Toyota",
                "model": "Camry",
                "trim": "SE",
                "year": 2021,
                "mileage_miles": 45000,
                "fuel": "Gasoline",
                "transmission": "Automatic",
                "drivetrain": "Front-wheel Drive",
                "body_type": "Sedan",
            },
        )
        assert resp.status_code == 200, resp.text
        data = resp.json()

    assert abs(data["estimated_price_exact"] - notebook_price) < 0.02
    assert data["estimated_price_usd"] == round(notebook_price)
    assert data["range_low_usd"] <= data["estimated_price_usd"] <= data["range_high_usd"]
    assert data["car_year"] == 2026
    assert data["accuracy_note"] is not None
