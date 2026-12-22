"""Strict Pydantic v2 schemas for Dual-Market (USA + Russia) StickerPrice API.

USA and Russia schemas use `extra="forbid"` so fields from one market can never
leak into or be silently accepted by the other market's endpoints.
"""

from __future__ import annotations

import re
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

VIN_REGEX = re.compile(r"^[A-HJ-NPR-Z0-9]{17}$")
ZIP_REGEX = re.compile(r"^\d{5}$")


# ---------------------------------------------------------------------------
# Market 1: USA (Cars.com · USD · miles · CAR_YEAR = 2026)
# ---------------------------------------------------------------------------


class VehicleInput(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")

    make: str = Field(..., min_length=1, max_length=60, description="Vehicle manufacturer")
    model: str = Field(..., min_length=1, max_length=80, description="Vehicle model name")
    year: int = Field(..., ge=2000, le=2025, description="Model year (2000–2025)")
    mileage_miles: int = Field(
        ..., ge=1, le=400_000, description="Odometer mileage in miles (1–400,000)"
    )

    trim: str | None = Field(default=None, max_length=100)
    msrp_usd: float | None = Field(
        default=None,
        ge=5_000,
        le=500_000,
        description="Original factory MSRP in USD ($5,000–$500,000)",
    )
    fuel: str | None = Field(default=None, max_length=60)
    transmission: str | None = Field(default=None, max_length=60)
    drivetrain: str | None = Field(default=None, max_length=60)
    body_type: str | None = Field(default=None, max_length=60)
    vin: str | None = Field(
        default=None,
        description="Optional 17-character VIN (never logged or included in share URLs)",
    )
    seller_zip: str | None = Field(
        default=None,
        description="Optional 5-digit US ZIP code (never logged or included in share URLs)",
    )

    @field_validator("trim", "fuel", "transmission", "drivetrain", "body_type", mode="before")
    @classmethod
    def empty_str_to_none(cls, value: object) -> object:
        if isinstance(value, str) and value.strip() == "":
            return None
        return value

    @field_validator("vin", mode="before")
    @classmethod
    def validate_vin(cls, value: object) -> str | None:
        if value is None:
            return None
        if not isinstance(value, str):
            raise ValueError("VIN must be a 17-character alphanumeric string.")
        cleaned = value.strip().upper()
        if cleaned == "":
            return None
        if not VIN_REGEX.match(cleaned):
            raise ValueError(
                "VIN must be exactly 17 letters/digits and cannot contain I, O, or Q."
            )
        return cleaned

    @field_validator("seller_zip", mode="before")
    @classmethod
    def validate_zip(cls, value: object) -> str | None:
        if value is None:
            return None
        if not isinstance(value, str):
            raise ValueError("ZIP code must be a 5-digit US postal code.")
        cleaned = value.strip()
        if cleaned == "":
            return None
        if not ZIP_REGEX.match(cleaned):
            raise ValueError("ZIP code must be exactly 5 digits (for example, 90210).")
        return cleaned


class PredictRequest(VehicleInput):
    """Single USA vehicle advertised price estimation request."""


class PredictResponse(BaseModel):
    market: Literal["us"] = "us"
    currency: Literal["USD"] = "USD"
    distance_unit: Literal["mi"] = "mi"
    estimated_price_usd: int
    estimated_price_exact: float
    range_low_usd: int
    range_high_usd: int
    range_coverage_pct: int
    price_band: str
    typical_msrp_used: bool
    typical_msrp_usd: int | None
    has_vin: bool
    has_msrp: bool
    accuracy_note: str | None
    car_year: int
    label: str = "Estimated advertised price"


class CurveRequest(VehicleInput):
    vary: Literal["mileage", "year"] = Field(
        default="mileage", description="Dimension to sweep across"
    )


class CurvePoint(BaseModel):
    x: int
    estimated_price_usd: int
    range_low_usd: int
    range_high_usd: int


class CurveResponse(BaseModel):
    market: Literal["us"] = "us"
    currency: Literal["USD"] = "USD"
    distance_unit: Literal["mi"] = "mi"
    vary: Literal["mileage", "year"]
    base_value: int
    base_price_usd: int
    points: list[CurvePoint]


# ---------------------------------------------------------------------------
# Market 2: Russia (Drom.ru 2007–2025 · RUB · km · fixed date 2025-06-01)
# ---------------------------------------------------------------------------


class RuVehicleInput(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")

    brand: str = Field(..., min_length=1, max_length=60, description="Drom brand slug (e.g. toyota, lada)")
    name: str = Field(..., min_length=1, max_length=100, description="Full brand + model name (e.g. Toyota Camry, Лада Веста)")
    year: int = Field(..., ge=1980, le=2025, description="Production year (1980–2025)")
    mileage_km: int = Field(
        ..., ge=100, le=1_000_000, description="Odometer distance in kilometers (100–1,000,000 km)"
    )

    engine_litres: float | None = Field(
        default=None, ge=0.5, le=9.0, description="Engine displacement in litres (0.5–9.0 L)"
    )
    horsepower: int | None = Field(
        default=None, ge=20, le=1500, description="Engine power in horsepower (20–1,500 hp)"
    )
    fuel: str | None = Field(default=None, max_length=60, description="Russian fuel type (e.g. бензин, дизель)")
    transmission: str | None = Field(default=None, max_length=60, description="Russian gearbox (e.g. АКПП, МКПП, CVT, РКПП)")
    drive: str | None = Field(default=None, max_length=60, description="Russian drivetrain (e.g. передний, задний, 4WD)")
    steering: str | None = Field(default=None, max_length=60, description="Steering wheel side (левый, правый)")
    body_type: str | None = Field(default=None, max_length=160, description="Russian body type (e.g. седан, джип/suv 5 дв.)")
    color: str | None = Field(default=None, max_length=60, description="Russian exterior color (e.g. черный, белый)")
    trim: str | None = Field(default=None, max_length=120, description="Optional trim / configuration string")
    region: str | None = Field(default=None, max_length=100, description="Region (e.g. Москва, Новосибирская область)")
    city: str | None = Field(default=None, max_length=100, description="City (e.g. Москва, Новосибирск)")
    generation: int | None = Field(default=None, ge=1, le=20, description="Optional model generation number")
    restyling: int | None = Field(default=None, ge=0, le=10, description="Optional restyling index")
    needs_repair: bool = Field(default=False, description="Whether the vehicle requires repair ('ремонт')")

    @field_validator(
        "fuel",
        "transmission",
        "drive",
        "steering",
        "body_type",
        "color",
        "trim",
        "region",
        "city",
        mode="before",
    )
    @classmethod
    def empty_ru_str_to_none(cls, value: object) -> object:
        if isinstance(value, str) and value.strip() == "":
            return None
        return value


class RuPredictRequest(RuVehicleInput):
    """Single Russian vehicle advertised price estimation request."""


class RuPredictResponse(BaseModel):
    market: Literal["ru"] = "ru"
    currency: Literal["RUB"] = "RUB"
    distance_unit: Literal["km"] = "km"
    estimated_price_rub: int
    estimated_price_exact: float
    range_low_rub: int
    range_high_rub: int
    range_coverage_pct: int
    price_band: str
    reference_listing_date: str
    vehicle_age: int
    imputed_engine_used: bool
    imputed_hp_used: bool
    accuracy_note: str | None
    label: str = "Estimated advertised price (mid-2025)"


class RuCurveRequest(RuVehicleInput):
    vary: Literal["mileage_km", "mileage", "year"] = Field(
        default="mileage_km", description="Dimension to sweep across (km or year)"
    )


class RuCurvePoint(BaseModel):
    x: int
    estimated_price_rub: int
    range_low_rub: int
    range_high_rub: int


class RuCurveResponse(BaseModel):
    market: Literal["ru"] = "ru"
    currency: Literal["RUB"] = "RUB"
    distance_unit: Literal["km"] = "km"
    vary: Literal["mileage_km", "year"]
    base_value: int
    base_price_rub: int
    points: list[RuCurvePoint]


# ---------------------------------------------------------------------------
# Unified Health Schema
# ---------------------------------------------------------------------------


class MarketHealthStatus(BaseModel):
    loaded: bool
    model: str | None
    file_size_bytes: int | None = None
    reference: str | int | None = None


class DualMarketsHealth(BaseModel):
    us: MarketHealthStatus
    ru: MarketHealthStatus


class HealthResponse(BaseModel):
    status: str
    markets: DualMarketsHealth
    combined_model_bytes: int
    process_rss_mb: float
    # Legacy USA fields kept for 100% backward compatibility
    model_loaded: bool
    model_class: str | None
    car_year: int
    uptime_seconds: float
