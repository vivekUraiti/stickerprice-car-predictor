"""Validation, edge-case, curve, and privacy tests for StickerPrice API."""

from __future__ import annotations

import logging

import pytest
from fastapi.testclient import TestClient

from api.app.main import app


@pytest.fixture(scope="module")
def client() -> TestClient:
    with TestClient(app) as c:
        yield c


def test_health_and_metadata_endpoints(client: TestClient) -> None:
    root = client.get("/")
    assert root.status_code == 200
    assert root.json()["health"] == "/health"
    assert root.json()["docs"] == "/docs"
    assert root.json()["model_loaded"] is True

    health = client.get("/health")
    assert health.status_code == 200
    assert health.json()["model_loaded"] is True
    assert health.json()["car_year"] == 2026

    for endpoint in ("/options", "/insights", "/metrics"):
        res = client.get(endpoint)
        assert res.status_code == 200
        assert isinstance(res.json(), dict)


def test_cors_and_proxy_ip_and_model_path_helpers(monkeypatch: pytest.MonkeyPatch) -> None:
    from types import SimpleNamespace
    from api.app.data_loader import create_store
    from api.app.main import _get_client_ip, parse_cors_origins

    assert "http://localhost:3000" in parse_cors_origins(None)
    assert parse_cors_origins(" https://app.vercel.app/ , https://demo.example.com/// , ") == [
        "https://app.vercel.app",
        "https://demo.example.com",
    ]

    fake_req = SimpleNamespace(
        headers={"x-forwarded-for": "203.0.113.10, 10.0.0.1"},
        client=SimpleNamespace(host="10.0.0.1"),
    )
    assert _get_client_ip(fake_req) == "203.0.113.10"

    from pathlib import Path
    monkeypatch.setenv("MODEL_PATH", "/tmp/custom/model.joblib")
    monkeypatch.delenv("MODEL_DIR", raising=False)
    s = create_store()
    assert str(s.resolved_model_path) == "/tmp/custom/model.joblib"
    assert s.artifacts_dir == Path("/tmp/custom").resolve()


def test_unknown_make_model_gracefully_predicts(client: TestClient) -> None:
    res = client.post(
        "/predict",
        json={
            "make": "NeverHeardOfMotors",
            "model": "PhantomX99",
            "year": 2020,
            "mileage_miles": 50000,
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert 1000 <= body["estimated_price_usd"] <= 250000
    assert body["range_low_usd"] <= body["estimated_price_usd"] <= body["range_high_usd"]


@pytest.mark.parametrize(
    "payload",
    [
        {"make": "Toyota", "year": 2021, "mileage_miles": 45000},
        {"make": "Toyota", "model": "Camry", "year": 1885, "mileage_miles": 45000},
        {"make": "Toyota", "model": "Camry", "year": 1999, "mileage_miles": 45000},
        {"make": "Toyota", "model": "Camry", "year": 2026, "mileage_miles": 45000},
        {"make": "Toyota", "model": "Camry", "year": 2035, "mileage_miles": 45000},
        {"make": "Toyota", "model": "Camry", "year": 2021, "mileage_miles": 0},
        {"make": "Toyota", "model": "Camry", "year": 2021, "mileage_miles": -50},
        {"make": "Toyota", "model": "Camry", "year": 2021, "mileage_miles": 999999},
        {"make": "Toyota", "model": "Camry", "year": 2021, "mileage_miles": 45000, "msrp_usd": 400},
        {"make": "Toyota", "model": "Camry", "year": 2021, "mileage_miles": 45000, "msrp_usd": 900000},
        {"make": "Toyota", "model": "Camry", "year": 2021, "mileage_miles": 45000, "vin": "SHORT123"},
        {"make": "Toyota", "model": "Camry", "year": 2021, "mileage_miles": 45000, "vin": "4T1G11AK0MU12345I"},
        {"make": "Toyota", "model": "Camry", "year": 2021, "mileage_miles": 45000, "seller_zip": "ABCDE"},
    ],
)
def test_impossible_and_missing_inputs_rejected(client: TestClient, payload: dict) -> None:
    res = client.post("/predict", json=payload)
    assert res.status_code == 422


def test_vin_and_zip_never_logged_or_echoed_on_error(
    client: TestClient, caplog: pytest.LogCaptureFixture
) -> None:
    secret_valid_vin = "4T1G11AK0MU543210"
    secret_bad_vin = "4T1G11AK0MU54321O"
    secret_valid_zip = "94107"
    secret_bad_zip = "9410X"

    with caplog.at_level(logging.DEBUG):
        ok = client.post(
            "/predict",
            json={
                "make": "Toyota",
                "model": "Camry",
                "year": 2021,
                "mileage_miles": 45000,
                "vin": secret_valid_vin,
                "seller_zip": secret_valid_zip,
            },
        )
        assert ok.status_code == 200
        assert ok.json()["has_vin"] is True

        bad = client.post(
            "/predict",
            json={
                "make": "Toyota",
                "model": "Camry",
                "year": 2021,
                "mileage_miles": 45000,
                "vin": secret_bad_vin,
                "seller_zip": secret_bad_zip,
            },
        )
        assert bad.status_code == 422
        assert secret_bad_vin not in bad.text
        assert secret_bad_zip not in bad.text

    combined_logs = "\n".join(rec.getMessage() for rec in caplog.records)
    for sensitive in (secret_valid_vin, secret_bad_vin, secret_valid_zip, secret_bad_zip):
        assert sensitive not in combined_logs


def test_curve_mileage_and_year(client: TestClient) -> None:
    for vary in ("mileage", "year"):
        res = client.post(
            "/curve",
            json={
                "make": "Toyota",
                "model": "Camry",
                "trim": "SE",
                "year": 2021,
                "mileage_miles": 45000,
                "vary": vary,
            },
        )
        assert res.status_code == 200
        body = res.json()
        assert body["vary"] == vary
        assert len(body["points"]) >= 10
        assert all(p["range_low_usd"] <= p["estimated_price_usd"] <= p["range_high_usd"] for p in body["points"])



def test_russia_endpoints_and_zero_cross_contamination(client: TestClient) -> None:
    health = client.get("/health").json()
    assert health["status"] == "ok"
    assert health["markets"]["us"]["loaded"] is True
    assert health["markets"]["ru"]["loaded"] is True
    assert health["markets"]["us"]["model"] == "LGBMRegressor"
    assert health["markets"]["ru"]["model"] == "LGBMRegressor"

    for ep in ("/api/us/options", "/api/us/insights", "/api/us/metrics", "/api/ru/options"):
        r = client.get(ep)
        assert r.status_code == 200
        assert isinstance(r.json(), dict)

    # Reject USA fields sent to Russia endpoint (extra="forbid")
    cross_ru = client.post(
        "/api/ru/predict",
        json={
            "brand": "toyota",
            "name": "Toyota Camry",
            "year": 2018,
            "mileage_km": 90000,
            "mileage_miles": 55000,
        },
    )
    assert cross_ru.status_code == 422

    # Reject Russia fields sent to USA endpoint (extra="forbid")
    cross_us = client.post(
        "/api/us/predict",
        json={
            "make": "Toyota",
            "model": "Camry",
            "year": 2021,
            "mileage_miles": 45000,
            "mileage_km": 72000,
        },
    )
    assert cross_us.status_code == 422

    # Russia curve across km and year
    for vary in ("mileage_km", "year"):
        rc = client.post(
            "/api/ru/curve",
            json={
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
                "region": "Новосибирская область",
                "city": "Новосибирск",
                "vary": vary,
            },
        )
        assert rc.status_code == 200
        body = rc.json()
        assert body["market"] == "ru"
        assert body["currency"] == "RUB"
        assert len(body["points"]) >= 10
        assert all(
            p["range_low_rub"] <= p["estimated_price_rub"] <= p["range_high_rub"]
            for p in body["points"]
        )
