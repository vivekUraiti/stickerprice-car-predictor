"""StickerPrice FastAPI application.

Privacy guarantees:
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

from api.app.data_loader import ArtifactStore, create_store
from api.app.predictor import predict_curve, predict_single
from api.app.schemas import (
    CurveRequest,
    CurveResponse,
    HealthResponse,
    PredictRequest,
    PredictResponse,
)
from ml.features import CAR_YEAR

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
store: ArtifactStore = create_store()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    store.load()
    logger.info(
        "Loaded model artifact (%s) from %s",
        store.model_class,
        store.resolved_model_path,
    )
    yield


app = FastAPI(
    title="StickerPrice API",
    description="Used car advertised price estimation API powered by the Cars.com 1.6M dataset.",
    version="1.0.0",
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


def _require_ready() -> None:
    if not store.is_ready:
        raise HTTPException(
            status_code=503, detail="Pricing model is still loading. Please retry shortly."
        )


@app.get("/")
@limiter.limit(RATE_LIMIT_READ)
def root(request: Request) -> dict[str, Any]:
    return {
        "service": "StickerPrice API",
        "status": "ok" if store.is_ready else "loading",
        "model_loaded": store.is_ready,
        "model_class": store.model_class,
        "car_year": CAR_YEAR,
        "health": "/health",
        "docs": "/docs",
    }


@app.get("/health", response_model=HealthResponse)
@limiter.limit(RATE_LIMIT_READ)
def health(request: Request) -> HealthResponse:
    return HealthResponse(
        status="ok" if store.is_ready else "loading",
        model_loaded=store.is_ready,
        model_class=store.model_class,
        car_year=CAR_YEAR,
        uptime_seconds=round(time.monotonic() - store.started_at, 2),
    )


@app.get("/options")
@limiter.limit(RATE_LIMIT_READ)
def get_options(request: Request) -> JSONResponse:
    _require_ready()
    return JSONResponse(
        content=store.options,
        headers={"Cache-Control": "public, max-age=3600"},
    )


@app.get("/insights")
@limiter.limit(RATE_LIMIT_READ)
def get_insights(request: Request) -> JSONResponse:
    _require_ready()
    return JSONResponse(
        content=store.insights,
        headers={"Cache-Control": "public, max-age=3600"},
    )


@app.get("/metrics")
@limiter.limit(RATE_LIMIT_READ)
def get_metrics(request: Request) -> JSONResponse:
    _require_ready()
    return JSONResponse(
        content=store.metrics,
        headers={"Cache-Control": "public, max-age=3600"},
    )


@app.post("/predict", response_model=PredictResponse)
@limiter.limit(RATE_LIMIT_PREDICT)
def predict(request: Request, payload: PredictRequest) -> PredictResponse:
    _require_ready()
    return predict_single(payload, store)


@app.post("/curve", response_model=CurveResponse)
@limiter.limit(RATE_LIMIT_PREDICT)
def curve(request: Request, payload: CurveRequest) -> CurveResponse:
    _require_ready()
    return predict_curve(payload, store)
