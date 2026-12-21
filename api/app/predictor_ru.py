"""Russian market inference helpers importing ml.ru.features exclusively.

Zero imports from ml.features / ml.us so USA rules (CAR_YEAR=2026, miles, MSRP, VIN)
can never touch Russian predictions.
"""

from __future__ import annotations

from typing import Any

import numpy as np
import pandas as pd

from api.app.data_loader import ArtifactStore
from api.app.schemas import (
    RuCurvePoint,
    RuCurveRequest,
    RuCurveResponse,
    RuPredictRequest,
    RuPredictResponse,
)
from ml.ru.features import (
    DEFAULT_LISTING_DATE,
    REFERENCE_LISTING_YEAR,
    add_features,
    get_inputs,
    predict_ready_matrix,
)

MIN_PRED_RUB = 50_000
MAX_PRED_RUB = 50_000_000


def _request_to_row_ru(req: RuPredictRequest | RuCurveRequest) -> dict[str, Any]:
    return {
        "brand": req.brand,
        "name": req.name,
        "year": req.year,
        "listing_date": DEFAULT_LISTING_DATE,
        "mileage_km": req.mileage_km,
        "engine_litres": req.engine_litres if req.engine_litres is not None else np.nan,
        "horsepower": req.horsepower if req.horsepower is not None else np.nan,
        "fuel": req.fuel if req.fuel is not None else np.nan,
        "transmission": req.transmission if req.transmission is not None else np.nan,
        "drive": req.drive if req.drive is not None else np.nan,
        "steering": req.steering if req.steering is not None else np.nan,
        "body_type": req.body_type if req.body_type is not None else np.nan,
        "color": req.color if req.color is not None else np.nan,
        "trim": req.trim if req.trim is not None else np.nan,
        "region": req.region if req.region is not None else np.nan,
        "city": req.city if req.city is not None else np.nan,
        "generation": req.generation if req.generation is not None else np.nan,
        "restyling": req.restyling if req.restyling is not None else np.nan,
        "notes": "ремонт" if req.needs_repair else np.nan,
    }


def _find_error_band_ru(price_rub: float, error_bands: list[dict[str, Any]]) -> dict[str, Any]:
    for band in error_bands:
        lo = band.get("min_rub", 0)
        hi = band.get("max_rub")
        if price_rub >= lo and (hi is None or price_rub < hi):
            return band
    if error_bands:
        return error_bands[-1]
    spread = round(price_rub * 0.14)
    return {"band": "Overall", "p15": -spread, "p85": spread}


def _compute_range_ru(price_rub: float, error_bands: list[dict[str, Any]]) -> tuple[int, int, str]:
    band = _find_error_band_ru(price_rub, error_bands)
    p15 = float(band.get("p15", -price_rub * 0.14))
    p85 = float(band.get("p85", price_rub * 0.14))
    est_int = max(MIN_PRED_RUB, min(MAX_PRED_RUB, round(price_rub)))
    low = max(MIN_PRED_RUB, min(est_int, round(price_rub + p15)))
    high = min(MAX_PRED_RUB, max(est_int, round(price_rub + p85)))
    return low, high, str(band.get("band", "Overall"))


def _predict_rows_ru(rows: list[dict[str, Any]], store: ArtifactStore) -> np.ndarray:
    assert store.model_bundle is not None, "Russian model bundle not loaded"
    df = pd.DataFrame(rows)
    engineered = add_features(df)
    X = get_inputs(engineered)
    X_ready = store.model_bundle["preparation"].transform(X)
    return predict_ready_matrix(store.model_bundle, X_ready)


def predict_single_ru(req: RuPredictRequest, store: ArtifactStore) -> RuPredictResponse:
    assert store.model_bundle is not None, "Russian model bundle not loaded"
    raw_pred = float(_predict_rows_ru([_request_to_row_ru(req)], store)[0])
    est_int = max(MIN_PRED_RUB, min(MAX_PRED_RUB, round(raw_pred)))

    error_bands = store.insights.get("error_bands", [])
    coverage_pct = int(
        store.insights.get("typical_range_percentiles", {}).get("coverage_pct", 70)
    )
    range_low, range_high, price_band = _compute_range_ru(raw_pred, error_bands)

    vehicle_age = max(0, REFERENCE_LISTING_YEAR - req.year)
    imputed_engine = req.engine_litres is None
    imputed_hp = req.horsepower is None

    notes: list[str] = []
    if imputed_engine or imputed_hp:
        notes.append("Engine volume or horsepower was omitted and filled from training medians.")
    if not req.region:
        notes.append("Adding region and city refines regional Russian market pricing.")
    accuracy_note = " ".join(notes) if notes else None

    return RuPredictResponse(
        estimated_price_rub=est_int,
        estimated_price_exact=round(raw_pred, 2),
        range_low_rub=range_low,
        range_high_rub=range_high,
        range_coverage_pct=coverage_pct,
        price_band=price_band,
        reference_listing_date=DEFAULT_LISTING_DATE,
        vehicle_age=vehicle_age,
        imputed_engine_used=imputed_engine,
        imputed_hp_used=imputed_hp,
        accuracy_note=accuracy_note,
    )


def predict_curve_ru(req: RuCurveRequest, store: ArtifactStore) -> RuCurveResponse:
    base_row = _request_to_row_ru(req)
    error_bands = store.insights.get("error_bands", [])
    vary_norm = "year" if req.vary == "year" else "mileage_km"

    if vary_norm == "mileage_km":
        grid = [
            10_000,
            25_000,
            40_000,
            60_000,
            80_000,
            100_000,
            120_000,
            140_000,
            160_000,
            180_000,
            200_000,
            225_000,
            250_000,
            300_000,
            350_000,
        ]
        if req.mileage_km not in grid:
            grid.append(req.mileage_km)
        x_values = sorted(set(x for x in grid if 100 <= x <= 1_000_000))
        rows = [{**base_row, "mileage_km": x} for x in x_values]
        base_value = req.mileage_km
    else:
        min_y = max(1980, min(req.year - 8, 2012))
        max_y = min(2025, max(req.year + 4, 2025))
        x_values = sorted(set(list(range(min_y, max_y + 1)) + [req.year]))
        rows = [{**base_row, "year": y} for y in x_values]
        base_value = req.year

    preds = _predict_rows_ru(rows, store)
    points: list[RuCurvePoint] = []
    base_price_rub = MIN_PRED_RUB
    for x_val, pred in zip(x_values, preds):
        est = max(MIN_PRED_RUB, min(MAX_PRED_RUB, round(float(pred))))
        lo, hi, _ = _compute_range_ru(float(pred), error_bands)
        if x_val == base_value:
            base_price_rub = est
        points.append(
            RuCurvePoint(
                x=int(x_val),
                estimated_price_rub=est,
                range_low_rub=lo,
                range_high_rub=hi,
            )
        )

    return RuCurveResponse(
        vary=vary_norm,
        base_value=base_value,
        base_price_rub=base_price_rub,
        points=points,
    )
