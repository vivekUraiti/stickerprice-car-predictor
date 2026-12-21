"""StickerPrice Dual-Market (USA + Russia) FastAPI application.

Privacy & Isolation guarantees:
- USA (/api/us/* and legacy /*) and Russia (/api/ru/*) use separate models,
  separate feature pipelines, and strict extra="forbid" Pydantic schemas.
- Never logs request bodies, client IPs, raw VINs, or seller ZIP codes.
- Validation error responses scrub raw input values for vin, seller_zip, and root body errors.
"""

import logging
import os
import time
from contextlib import asynccontextmanager
from typing import Any

from fastapi import FastAPI, HTTPException, Request
from fastapi.encoders import jsonable_encoder
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.util import get_remote_address

from api.app.data_loader import (
    ArtifactStore,
    DualMarketStore,
    create_dual_store,
    get_process_rss_mb,
)
from api.app.predictor import predict_curve, predict_single
from api.app.predictor_ru import predict_curve_ru, predict_single_ru
from api.app.schemas import (
    CurveRequest,
    CurveResponse,
    DualMarketsHealth,
    HealthResponse,
    MarketHealthStatus,
    PredictRequest,
    PredictResponse,
    RuCurveRequest,
    RuCurveResponse,
    RuPredictRequest,
    RuPredictResponse,
)
from ml.features import CAR_YEAR
from ml.ru.features import DEFAULT_LISTING_DATE

logger = logging.getLogger("stickerprice.api")
logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")

SENSITIVE_FIELDS = {"vin", "seller_zip"}
DEFAULT_CORS_ORIGINS = ["http://localhost:3000", "http://127.0.0.1:3000"]


def parse_cors_origins(raw: str | None) -> list[str]:
    """Parse comma-separated CORS origins, trimming whitespace and trailing slashes."""
    if not raw:
        return list(DEFAULT_CORS_ORIGINS)
    seen: set[str] = set()
    origins: list[str] = []
    for item in raw.split(","):
        cleaned = item.strip().rstrip("/")
        if cleaned and cleaned not in seen:
            seen.add(cleaned)
            origins.append(cleaned)
    return origins or list(DEFAULT_CORS_ORIGINS)


def _get_client_ip(request: Request) -> str:
    """Resolve real client IP behind reverse proxies (e.g., Hugging Face Spaces)."""
    forwarded = request.headers.get("x-forwarded-for", "")
    if forwarded:
        first = forwarded.split(",")[0].strip()
        if first:
            return first
    real_ip = request.headers.get("x-real-ip", "").strip()
    if real_ip:
        return real_ip
    return get_remote_address(request)


RATE_LIMIT_ENABLED = os.environ.get("RATE_LIMIT_ENABLED", "true").lower() != "false"
RATE_LIMIT_PREDICT = os.environ.get("RATE_LIMIT_PREDICT", "120/minute")
RATE_LIMIT_READ = os.environ.get("RATE_LIMIT_READ", "240/minute")

limiter = Limiter(key_func=_get_client_ip, enabled=RATE_LIMIT_ENABLED)
markets: DualMarketStore = create_dual_store()
# Legacy alias for existing imports (e.g. deploy/hf-space/app.py)
store: ArtifactStore = markets.us


@asynccontextmanager
async def lifespan(_app: FastAPI):
    markets.us.load()
    logger.info(
        "Loaded USA model (%s) from %s",
        markets.us.model_class,
        markets.us.resolved_model_path,
    )
    try:
        markets.ru.load()
        logger.info(
            "Loaded Russia model (%s) from %s",
            markets.ru.model_class,
            markets.ru.resolved_model_path,
        )
    except FileNotFoundError as exc:
        logger.warning("Russia model artifact not available at startup: %s", exc)
    logger.info(
        "Dual-market ready | combined_disk=%.2f MB | rss=%.1f MB",
        markets.combined_model_bytes / 1_000_000,
        get_process_rss_mb(),
    )
    yield


app = FastAPI(
    title="StickerPrice Dual-Market API",
    description="Dual-market used car advertised price estimation API (USA Cars.com USD + Russia Drom.ru RUB).",
    version="2.0.0",
    lifespan=lifespan,
)

app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

allowed_origins = parse_cors_origins(os.environ.get("CORS_ORIGINS"))

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type"],
)


@app.middleware("http")
async def privacy_safe_request_logger(request: Request, call_next):
    start = time.perf_counter()
    response = await call_next(request)
    elapsed_ms = (time.perf_counter() - start) * 1000.0
    logger.info(
        "%s %s -> %d (%.1fms)",
        request.method,
        request.url.path,
        response.status_code,
        elapsed_ms,
    )
    return response


@app.exception_handler(RequestValidationError)
async def scrub_sensitive_validation_errors(
    _request: Request, exc: RequestValidationError
) -> JSONResponse:
    sanitized: list[dict[str, Any]] = []
    for err in exc.errors():
        cleaned = dict(err)
        loc = cleaned.get("loc", ())
        inp = cleaned.get("input")
        has_sensitive_loc = any(str(part) in SENSITIVE_FIELDS for part in loc)
        has_sensitive_dict = isinstance(inp, dict) and any(
            k in SENSITIVE_FIELDS for k in inp
        )
        is_root_body = len(loc) == 1 and str(loc[0]) == "body"
        if has_sensitive_loc or has_sensitive_dict or is_root_body:
            cleaned.pop("input", None)
        sanitized.append(cleaned)
    return JSONResponse(status_code=422, content=jsonable_encoder({"detail": sanitized}))


def _require_us_ready() -> None:
    if not markets.us.is_ready:
        raise HTTPException(
            status_code=503, detail="USA pricing model is still loading. Please retry shortly."
        )


def _require_ru_ready() -> None:
    if not markets.ru.is_ready:
        raise HTTPException(
            status_code=503, detail="Russia pricing model is still loading. Please retry shortly."
        )


@app.get("/")
@limiter.limit(RATE_LIMIT_READ)
def root(request: Request) -> dict[str, Any]:
    both_ok = markets.us.is_ready and markets.ru.is_ready
    return {
        "service": "StickerPrice Dual-Market API",
        "version": "2.0.0",
        "status": "ok" if both_ok else ("degraded" if markets.us.is_ready else "loading"),
        "markets": {
            "us": {
                "loaded": markets.us.is_ready,
                "model": markets.us.model_class,
                "currency": "USD",
                "unit": "mi",
                "car_year": CAR_YEAR,
            },
            "ru": {
                "loaded": markets.ru.is_ready,
                "model": markets.ru.model_class,
                "currency": "RUB",
                "unit": "km",
                "reference_listing_date": DEFAULT_LISTING_DATE,
            },
        },
        "model_loaded": markets.us.is_ready,
        "model_class": markets.us.model_class,
        "car_year": CAR_YEAR,
        "health": "/health",
        "docs": "/docs",
    }


@app.get("/health", response_model=HealthResponse)
@limiter.limit(RATE_LIMIT_READ)
def health(request: Request) -> HealthResponse:
    both_ok = markets.us.is_ready and markets.ru.is_ready
    return HealthResponse(
        status="ok" if both_ok else ("degraded" if markets.us.is_ready else "loading"),
        markets=DualMarketsHealth(
            us=MarketHealthStatus(
                loaded=markets.us.is_ready,
                model=markets.us.model_class,
                file_size_bytes=markets.us.file_size_bytes,
                reference=CAR_YEAR,
            ),
            ru=MarketHealthStatus(
                loaded=markets.ru.is_ready,
                model=markets.ru.model_class,
                file_size_bytes=markets.ru.file_size_bytes,
                reference=DEFAULT_LISTING_DATE,
            ),
        ),
        combined_model_bytes=markets.combined_model_bytes,
        process_rss_mb=get_process_rss_mb(),
        model_loaded=markets.us.is_ready,
        model_class=markets.us.model_class,
        car_year=CAR_YEAR,
        uptime_seconds=round(time.monotonic() - markets.started_at, 2),
    )


# ---------------------------------------------------------------------------
# USA Market Routes (/api/us/* + legacy root aliases)
# ---------------------------------------------------------------------------


@app.get("/options")
@app.get("/api/us/options")
@limiter.limit(RATE_LIMIT_READ)
def get_us_options(request: Request) -> JSONResponse:
    _require_us_ready()
    return JSONResponse(
        content=markets.us.options,
        headers={"Cache-Control": "public, max-age=3600"},
    )


@app.get("/insights")
@app.get("/api/us/insights")
@limiter.limit(RATE_LIMIT_READ)
def get_us_insights(request: Request) -> JSONResponse:
    _require_us_ready()
    return JSONResponse(
        content=markets.us.insights,
        headers={"Cache-Control": "public, max-age=3600"},
    )


@app.get("/metrics")
@app.get("/api/us/metrics")
@limiter.limit(RATE_LIMIT_READ)
def get_us_metrics(request: Request) -> JSONResponse:
    _require_us_ready()
    return JSONResponse(
        content=markets.us.metrics,
        headers={"Cache-Control": "public, max-age=3600"},
    )


@app.post("/predict", response_model=PredictResponse)
@app.post("/api/us/predict", response_model=PredictResponse)
@limiter.limit(RATE_LIMIT_PREDICT)
def predict_us(request: Request, payload: PredictRequest) -> PredictResponse:
    _require_us_ready()
    return predict_single(payload, markets.us)


@app.post("/curve", response_model=CurveResponse)
@app.post("/api/us/curve", response_model=CurveResponse)
@limiter.limit(RATE_LIMIT_PREDICT)
def curve_us(request: Request, payload: CurveRequest) -> CurveResponse:
    _require_us_ready()
    return predict_curve(payload, markets.us)


# ---------------------------------------------------------------------------
# Russia Market Routes (/api/ru/*)
# ---------------------------------------------------------------------------


@app.get("/api/ru/options")
@limiter.limit(RATE_LIMIT_READ)
def get_ru_options(request: Request) -> JSONResponse:
    _require_ru_ready()
    return JSONResponse(
        content=markets.ru.options,
        headers={"Cache-Control": "public, max-age=3600"},
    )


@app.get("/api/ru/insights")
@limiter.limit(RATE_LIMIT_READ)
def get_ru_insights(request: Request) -> JSONResponse:
    _require_ru_ready()
    return JSONResponse(
        content=markets.ru.insights,
        headers={"Cache-Control": "public, max-age=3600"},
    )


@app.get("/api/ru/metrics")
@limiter.limit(RATE_LIMIT_READ)
def get_ru_metrics(request: Request) -> JSONResponse:
    _require_ru_ready()
    return JSONResponse(
        content=markets.ru.metrics,
        headers={"Cache-Control": "public, max-age=3600"},
    )


@app.post("/api/ru/predict", response_model=RuPredictResponse)
@limiter.limit(RATE_LIMIT_PREDICT)
def predict_ru(request: Request, payload: RuPredictRequest) -> RuPredictResponse:
    _require_ru_ready()
    return predict_single_ru(payload, markets.ru)


@app.post("/api/ru/curve", response_model=RuCurveResponse)
@limiter.limit(RATE_LIMIT_PREDICT)
def curve_ru(request: Request, payload: RuCurveRequest) -> RuCurveResponse:
    _require_ru_ready()
    return predict_curve_ru(payload, markets.ru)
