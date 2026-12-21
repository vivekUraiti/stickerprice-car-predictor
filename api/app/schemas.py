"""Strict Pydantic v2 schemas for StickerPrice API."""

from __future__ import annotations

import re
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

VIN_REGEX = re.compile(r"^[A-HJ-NPR-Z0-9]{17}$")
ZIP_REGEX = re.compile(r"^\d{5}$")


class VehicleInput(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")

    make: str = Field(..., min_length=1, max_length=60, description="Vehicle manufacturer")
    model: str = Field(..., min_length=1, max_length=80, description="Vehicle model name")
    year: int = Field(..., ge=1990, le=2027, description="Model year (1990–2027)")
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
    """Single vehicle advertised price estimation request."""


class PredictResponse(BaseModel):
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
    vary: Literal["mileage", "year"]
    base_value: int
    base_price_usd: int
    points: list[CurvePoint]


class HealthResponse(BaseModel):
    status: str
    model_loaded: bool
    model_class: str | None
    car_year: int
    uptime_seconds: float
