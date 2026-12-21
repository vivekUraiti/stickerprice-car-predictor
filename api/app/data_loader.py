"""Dual-market artifact loader for StickerPrice API (USA + Russia).

Maintains strict separation between `us` (`ml/us/*` or legacy `ml/artifacts/*`)
and `ru` (`ml/ru/*`).
"""

from __future__ import annotations

import json
import os
import resource
import sys
import time
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

import joblib

REPO_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_US_DIR = REPO_ROOT / "ml" / "us"
LEGACY_US_ARTIFACTS_DIR = REPO_ROOT / "ml" / "artifacts"
DEFAULT_RU_DIR = REPO_ROOT / "ml" / "ru"


def get_process_rss_mb() -> float:
    """Return current/peak RSS in MB (macOS reports bytes; Linux reports KiB)."""
    rss = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss
    if sys.platform == "darwin":
        return round(rss / 1_000_000, 2)
    return round(rss / 1_000, 2)


@dataclass
class ArtifactStore:
    artifacts_dir: Path
    model_path: Path | None = None
    default_model_filename: str = "model.joblib"
    json_filenames: dict[str, tuple[str, ...]] = field(
        default_factory=lambda: {
            "metrics": ("metrics_us.json", "metrics.json"),
            "insights": ("insights_us.json", "insights.json"),
            "options": ("options_us.json", "options.json"),
        }
    )
    model_bundle: dict[str, Any] | None = None
    metrics: dict[str, Any] = field(default_factory=dict)
    insights: dict[str, Any] = field(default_factory=dict)
    options: dict[str, Any] = field(default_factory=dict)
    started_at: float = field(default_factory=time.monotonic)

    @property
    def resolved_model_path(self) -> Path:
        if self.model_path is not None:
            return self.model_path
        return self.artifacts_dir / self.default_model_filename

    @property
    def is_ready(self) -> bool:
        return self.model_bundle is not None

    @property
    def model_class(self) -> str | None:
        if not self.model_bundle:
            return None
        return type(self.model_bundle["model"]).__name__

    @property
    def file_size_bytes(self) -> int | None:
        p = self.resolved_model_path
        return int(p.stat().st_size) if p.exists() else None

    def load(self) -> None:
        model_path = self.resolved_model_path
        if not model_path.exists():
            raise FileNotFoundError(f"Model artifact not found at {model_path}")
        self.model_bundle = joblib.load(model_path)

        for attr, candidates in self.json_filenames.items():
            for fname in candidates:
                p = self.artifacts_dir / fname
                if p.exists():
                    setattr(self, attr, json.loads(p.read_text()))
                    break


@dataclass
class DualMarketStore:
    us: ArtifactStore
    ru: ArtifactStore
    started_at: float = field(default_factory=time.monotonic)

    def load_all(self) -> None:
        self.us.load()
        self.ru.load()

    @property
    def combined_model_bytes(self) -> int:
        return (self.us.file_size_bytes or 0) + (self.ru.file_size_bytes or 0)


def create_store() -> ArtifactStore:
    """Create the USA store (honors MODEL_PATH and MODEL_DIR for backward compatibility)."""
    env_model_path = os.environ.get("MODEL_PATH", "").strip()
    env_dir = os.environ.get("MODEL_DIR", "").strip()

    if env_model_path:
        model_path = Path(env_model_path)
        artifacts_dir = Path(env_dir) if env_dir else model_path.resolve().parent
        return ArtifactStore(artifacts_dir=artifacts_dir, model_path=model_path)

    if env_dir:
        d = Path(env_dir)
        model_file = "model_us.joblib" if (d / "model_us.joblib").exists() else "model.joblib"
        return ArtifactStore(artifacts_dir=d, default_model_filename=model_file)

    if (DEFAULT_US_DIR / "model_us.joblib").exists():
        return ArtifactStore(
            artifacts_dir=DEFAULT_US_DIR,
            default_model_filename="model_us.joblib",
        )

    return ArtifactStore(
        artifacts_dir=LEGACY_US_ARTIFACTS_DIR,
        default_model_filename="model.joblib",
    )


def create_ru_store() -> ArtifactStore:
    """Create the strictly isolated Russian Drom.ru store."""
    env_ru_model = os.environ.get("RU_MODEL_PATH", "").strip()
    env_ru_dir = os.environ.get("RU_MODEL_DIR", "").strip()

    ru_json = {
        "metrics": ("metrics_ru.json",),
        "insights": ("insights_ru.json",),
        "options": ("options_ru.json",),
    }

    if env_ru_model:
        mp = Path(env_ru_model)
        ad = Path(env_ru_dir) if env_ru_dir else mp.resolve().parent
        return ArtifactStore(
            artifacts_dir=ad,
            model_path=mp,
            default_model_filename=mp.name,
            json_filenames=ru_json,
        )

    ru_dir = Path(env_ru_dir) if env_ru_dir else DEFAULT_RU_DIR
    if (ru_dir / "model_ru.joblib").exists():
        return ArtifactStore(
            artifacts_dir=ru_dir,
            default_model_filename="model_ru.joblib",
            json_filenames=ru_json,
        )

    fallback_pkl = REPO_ROOT / "russia_used_car_model.pkl"
    return ArtifactStore(
        artifacts_dir=ru_dir,
        model_path=fallback_pkl if fallback_pkl.exists() else None,
        default_model_filename="model_ru.joblib",
        json_filenames=ru_json,
    )


def create_dual_store() -> DualMarketStore:
    return DualMarketStore(us=create_store(), ru=create_ru_store())
