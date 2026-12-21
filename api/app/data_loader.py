"""Artifact loader for StickerPrice API.

Supports both:
- MODEL_PATH: direct path to the serialized model file (model.joblib / .pkl).
- MODEL_DIR: directory containing model.joblib and optional JSON artifacts.
"""

from __future__ import annotations

import json
import os
import time
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

import joblib

DEFAULT_ARTIFACTS_DIR = Path(__file__).resolve().parents[2] / "ml" / "artifacts"


@dataclass
class ArtifactStore:
    artifacts_dir: Path
    model_path: Path | None = None
    model_bundle: dict[str, Any] | None = None
    metrics: dict[str, Any] = field(default_factory=dict)
    insights: dict[str, Any] = field(default_factory=dict)
    options: dict[str, Any] = field(default_factory=dict)
    started_at: float = field(default_factory=time.monotonic)

    @property
    def resolved_model_path(self) -> Path:
        return self.model_path if self.model_path is not None else self.artifacts_dir / "model.joblib"

    @property
    def is_ready(self) -> bool:
        return self.model_bundle is not None

    @property
    def model_class(self) -> str | None:
        if not self.model_bundle:
            return None
        return type(self.model_bundle["model"]).__name__

    def load(self) -> None:
        model_path = self.resolved_model_path
        if not model_path.exists():
            raise FileNotFoundError(f"Model artifact not found at {model_path}")
        self.model_bundle = joblib.load(model_path)

        for attr, filename in (
            ("metrics", "metrics.json"),
            ("insights", "insights.json"),
            ("options", "options.json"),
        ):
            p = self.artifacts_dir / filename
            if p.exists():
                setattr(self, attr, json.loads(p.read_text()))


def create_store() -> ArtifactStore:
    env_model_path = os.environ.get("MODEL_PATH", "").strip()
    env_dir = os.environ.get("MODEL_DIR", "").strip()

    if env_model_path:
        model_path = Path(env_model_path)
        artifacts_dir = Path(env_dir) if env_dir else model_path.resolve().parent
        return ArtifactStore(artifacts_dir=artifacts_dir, model_path=model_path)

    artifacts_dir = Path(env_dir) if env_dir else DEFAULT_ARTIFACTS_DIR
    return ArtifactStore(artifacts_dir=artifacts_dir)
