"""Inference helpers importing ml.features directly (single source of truth)."""

from __future__ import annotations

from typing import Any

import numpy as np
import pandas as pd

from api.app.data_loader import ArtifactStore
from api.app.schemas import CurvePoint, CurveRequest, CurveResponse, PredictRequest, PredictResponse
from ml.features import CAR_YEAR, add_features, get_inputs

MIN_PRED_USD = 1_000
MAX_PRED_USD = 250_000


def _request_to_row(req: PredictRequest | CurveRequest) -> dict[str, Any]:
    return {
        "vin": req.vin if req.vin is not None else np.nan,
        "make": req.make,
        "model": req.model,
        "trim": req.trim if req.trim is not None else np.nan,
        "year": req.year,
        "mileage_miles": req.mileage_miles,
        "msrp_usd": req.msrp_usd if req.msrp_usd is not None else np.nan,
        "fuel": req.fuel if req.fuel is not None else np.nan,
        "transmission": req.transmission if req.transmission is not None else np.nan,
        "drivetrain": req.drivetrain if req.drivetrain is not None else np.nan,
        "body_type": req.body_type if req.body_type is not None else np.nan,
        "seller_zip": req.seller_zip if req.seller_zip is not None else np.nan,
    }


def _find_error_band(price: float, error_bands: list[dict[str, Any]]) -> dict[str, Any]:
    for band in error_bands:
        lo = band.get("min_usd", 0)
        hi = band.get("max_usd")
        if price >= lo and (hi is None or price < hi):
            return band
    if error_bands:
        return error_bands[-1]
    spread = round(price * 0.10)
    return {"band": "Overall", "p15": -spread, "p85": spread}


def _compute_range(price: float, error_bands: list[dict[str, Any]]) -> tuple[int, int, str]:
    band = _find_error_band(price, error_bands)
    p15 = float(band.get("p15", -price * 0.1))
    p85 = float(band.get("p85", price * 0.1))
    est_int = max(MIN_PRED_USD, min(MAX_PRED_USD, round(price)))
    low = max(MIN_PRED_USD, min(est_int, round(price + p15)))
    high = min(MAX_PRED_USD, max(est_int, round(price + p85)))
    return low, high, str(band.get("band", "Overall"))


def _predict_rows(rows: list[dict[str, Any]], store: ArtifactStore) -> np.ndarray:
    assert store.model_bundle is not None, "Model bundle not loaded"
    df = pd.DataFrame(rows)
    engineered = add_features(df)
    X = get_inputs(engineered, store.model_bundle["typical_msrp"])
    X_ready = store.model_bundle["preparation"].transform(X)
    preds = np.expm1(store.model_bundle["model"].predict(X_ready))
    return np.asarray(preds, dtype=float)


def predict_single(req: PredictRequest, store: ArtifactStore) -> PredictResponse:
    assert store.model_bundle is not None, "Model bundle not loaded"
    raw_pred = float(_predict_rows([_request_to_row(req)], store)[0])
    est_int = max(MIN_PRED_USD, min(MAX_PRED_USD, round(raw_pred)))

    error_bands = store.insights.get("error_bands", [])
    coverage_pct = int(
        store.insights.get("typical_range_percentiles", {}).get("coverage_pct", 70)
    )
    range_low, range_high, price_band = _compute_range(raw_pred, error_bands)

    typical_msrp_series = store.model_bundle["typical_msrp"]
    make_model = f"{req.make} {req.model}"
    typical_msrp_val = typical_msrp_series.get(make_model, np.nan)
    typical_msrp_usd = (
        round(float(typical_msrp_val)) if pd.notna(typical_msrp_val) else None
    )
    has_msrp = req.msrp_usd is not None
    has_vin = req.vin is not None
    typical_msrp_used = (not has_msrp) and (typical_msrp_usd is not None)

    if not has_msrp and not has_vin:
        accuracy_note = (
            "Adding original MSRP or a 17-character VIN can tighten this estimate."
        )
    elif not has_msrp:
        accuracy_note = "Adding the original factory MSRP can refine this estimate further."
    elif not has_vin:
        accuracy_note = "Adding a 17-character VIN can help distinguish engine and trim packages."
    else:
        accuracy_note = None

    return PredictResponse(
        estimated_price_usd=est_int,
        estimated_price_exact=round(raw_pred, 2),
        range_low_usd=range_low,
        range_high_usd=range_high,
        range_coverage_pct=coverage_pct,
        price_band=price_band,
        typical_msrp_used=typical_msrp_used,
        typical_msrp_usd=typical_msrp_usd,
        has_vin=has_vin,
        has_msrp=has_msrp,
        accuracy_note=accuracy_note,
        car_year=CAR_YEAR,
    )


def predict_curve(req: CurveRequest, store: ArtifactStore) -> CurveResponse:
    base_row = _request_to_row(req)
    error_bands = store.insights.get("error_bands", [])

    if req.vary == "mileage":
        grid = list(range(5_000, 205_000, 10_000)) + [225_000, 250_000]
        if req.mileage_miles not in grid:
            grid.append(req.mileage_miles)
        x_values = sorted(set(x for x in grid if 1 <= x <= 400_000))
        rows = [{**base_row, "mileage_miles": x} for x in x_values]
        base_value = req.mileage_miles
    else:
        min_y = max(1990, min(req.year - 8, 2014))
        max_y = min(2026, max(req.year + 4, 2026))
        x_values = sorted(set(list(range(min_y, max_y + 1)) + [req.year]))
        rows = [{**base_row, "year": y} for y in x_values]
        base_value = req.year

    preds = _predict_rows(rows, store)
    points: list[CurvePoint] = []
    base_price_usd = MIN_PRED_USD
    for x_val, pred in zip(x_values, preds):
        est = max(MIN_PRED_USD, min(MAX_PRED_USD, round(float(pred))))
        lo, hi, _ = _compute_range(float(pred), error_bands)
        if x_val == base_value:
            base_price_usd = est
        points.append(
            CurvePoint(
                x=int(x_val),
                estimated_price_usd=est,
                range_low_usd=lo,
                range_high_usd=hi,
            )
        )

    return CurveResponse(
        vary=req.vary,
        base_value=base_value,
        base_price_usd=base_price_usd,
        points=points,
    )
