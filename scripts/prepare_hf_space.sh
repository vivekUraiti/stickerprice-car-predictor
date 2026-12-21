#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
OUT_DIR="${ROOT_DIR}/deploy/hf-space"

MODEL_SRC="${ROOT_DIR}/ml/artifacts/model.joblib"
if [[ ! -f "${MODEL_SRC}" && -f "${ROOT_DIR}/used_car_price_model.pkl" ]]; then
  MODEL_SRC="${ROOT_DIR}/used_car_price_model.pkl"
fi

if [[ ! -f "${MODEL_SRC}" ]]; then
  echo "ERROR: No model artifact found at ml/artifacts/model.joblib or used_car_price_model.pkl" >&2
  exit 1
fi

for f in metrics.json insights.json options.json; do
  if [[ ! -f "${ROOT_DIR}/ml/artifacts/${f}" ]]; then
    echo "ERROR: Missing required artifact ml/artifacts/${f}" >&2
    exit 1
  fi
done

GRADIO_VERSION="6.15.1"
SPACES_VERSION="0.53.0"
if [[ -x "${ROOT_DIR}/.venv/bin/python" ]]; then
  GRADIO_VERSION="$("${ROOT_DIR}/.venv/bin/python" -c 'import importlib.metadata as m; print(m.version("gradio"))')"
  SPACES_VERSION="$("${ROOT_DIR}/.venv/bin/python" -c 'import importlib.metadata as m; print(m.version("spaces"))')"
fi

echo "Staging Hugging Face Gradio + ZeroGPU Space at: ${OUT_DIR}"
echo "Pinned sdk_version (gradio): ${GRADIO_VERSION} | spaces: ${SPACES_VERSION}"
rm -rf "${OUT_DIR}"
mkdir -p "${OUT_DIR}/api/app" "${OUT_DIR}/ml/artifacts"

# Copy API source (no tests, no __pycache__, no Dockerfile)
cp "${ROOT_DIR}/api/__init__.py" "${OUT_DIR}/api/__init__.py"
cp "${ROOT_DIR}/api/main.py" "${OUT_DIR}/api/main.py"
cp "${ROOT_DIR}/api/app/"*.py "${OUT_DIR}/api/app/"

# Copy shared ML feature logic and artifacts (no raw parquet, no train script)
cp "${ROOT_DIR}/ml/__init__.py" "${OUT_DIR}/ml/__init__.py"
cp "${ROOT_DIR}/ml/features.py" "${OUT_DIR}/ml/features.py"
cp "${MODEL_SRC}" "${OUT_DIR}/ml/artifacts/model.joblib"
cp "${ROOT_DIR}/ml/artifacts/metrics.json" "${OUT_DIR}/ml/artifacts/metrics.json"
cp "${ROOT_DIR}/ml/artifacts/insights.json" "${OUT_DIR}/ml/artifacts/insights.json"
cp "${ROOT_DIR}/ml/artifacts/options.json" "${OUT_DIR}/ml/artifacts/options.json"

# Pinned runtime requirements matching our Python 3.12 .venv
# (gradio and spaces are injected automatically by Hugging Face ZeroGPU)
cat > "${OUT_DIR}/requirements.txt" <<EOF
fastapi>=0.115.11
uvicorn[standard]>=0.34.0
pydantic>=2.11.10,<=2.12.5
slowapi==0.1.9
scikit-learn==1.6.1
lightgbm==4.6.0
numpy==2.2.3
pandas==2.2.3
joblib==1.4.2
EOF

# Gradio + ZeroGPU entrypoint mounting existing FastAPI app + /ui test panel
cat > "${OUT_DIR}/app.py" <<'EOF'
"""Hugging Face Free Gradio + ZeroGPU Space entrypoint for StickerPrice API.

- Preserves all FastAPI routes unchanged: /, /health, /options, /insights,
  /metrics, /predict, /curve, and /docs.
- Mounts a lightweight Gradio status/test UI onto /ui.
- Registers a @spaces.GPU callback (with local ImportError fallback) required
  by ZeroGPU Spaces at startup.
"""

from __future__ import annotations

import os
from pathlib import Path
from typing import Any

# Disable Gradio SSR node server to prevent port 7860 conflicts on HF Spaces
os.environ["GRADIO_SSR_MODE"] = "false"

import gradio as gr
import uvicorn

ROOT_DIR = Path(__file__).resolve().parent
ARTIFACTS_DIR = ROOT_DIR / "ml" / "artifacts"

os.environ.setdefault("MODEL_PATH", str(ARTIFACTS_DIR / "model.joblib"))
os.environ.setdefault("MODEL_DIR", str(ARTIFACTS_DIR))

from api.app.main import store  # noqa: E402
from api.app.predictor import predict_single  # noqa: E402
from api.app.schemas import PredictRequest  # noqa: E402
from api.main import app as fastapi_app  # noqa: E402

try:
    import spaces  # type: ignore

    gpu_decorator = spaces.GPU
except ImportError:
    def gpu_decorator(fn=None, **_kwargs):  # type: ignore
        if fn is None:
            return lambda f: f
        return fn


@gpu_decorator
def test_estimate(
    make: str,
    model: str,
    year: int,
    mileage_miles: int,
    trim: str,
) -> dict[str, Any]:
    """Quick ZeroGPU-compatible smoke test callback wired to the /ui panel."""
    if not store.is_ready:
        store.load()
    req = PredictRequest(
        make=make.strip(),
        model=model.strip(),
        year=int(year),
        mileage_miles=int(mileage_miles),
        trim=trim.strip() or None,
        fuel="Gasoline",
        transmission="Automatic",
        drivetrain="Front-wheel Drive",
        body_type="Sedan",
    )
    return predict_single(req, store).model_dump()


with gr.Blocks(title="StickerPrice API") as demo:
    gr.Markdown(
        "# StickerPrice API\n"
        "FastAPI backend for **estimated advertised used-car prices**.\n\n"
        "- JSON endpoints: `/`, `/health`, `/options`, `/insights`, `/metrics`, `/predict`, `/curve`\n"
        "- Interactive OpenAPI docs: `/docs`"
    )
    with gr.Row():
        make_in = gr.Textbox(label="Make", value="Toyota")
        model_in = gr.Textbox(label="Model", value="Camry")
        trim_in = gr.Textbox(label="Trim (optional)", value="SE")
    with gr.Row():
        year_in = gr.Number(label="Model Year", value=2021, precision=0)
        mileage_in = gr.Number(label="Mileage (miles)", value=45000, precision=0)
    run_btn = gr.Button("Test Estimate", variant="primary")
    output_json = gr.JSON(label="Estimated Advertised Price Response")
    run_btn.click(
        fn=test_estimate,
        inputs=[make_in, model_in, year_in, mileage_in, trim_in],
        outputs=output_json,
    )

app = gr.mount_gradio_app(fastapi_app, demo, path="/ui", ssr_mode=False)

if __name__ == "__main__":
    uvicorn.run(
        app,
        host="0.0.0.0",
        port=int(os.environ.get("PORT", 7860)),
        proxy_headers=True,
        forwarded_allow_ips="*",
    )
EOF

cat > "${OUT_DIR}/README.md" <<EOF
---
title: StickerPrice API
emoji: 🏷️
colorFrom: green
colorTo: yellow
sdk: gradio
sdk_version: ${GRADIO_VERSION}
python_version: 3.12
app_file: app.py
---

# StickerPrice API

FastAPI backend serving estimated advertised used-car prices from a LightGBM model evaluated on the USA Cars.com 1.6M dataset, deployed on a free Hugging Face Gradio + ZeroGPU Space.

## Endpoints

- \`GET /\` — Service status with links to \`/health\` and \`/docs\`
- \`GET /health\` — Model readiness check
- \`GET /options\` — Dependent make, model, trim, and spec options
- \`GET /insights\` — Aggregated dataset statistics and empirical error bands
- \`GET /metrics\` — Validation leaderboard, tuning log, and untouched test scores
- \`POST /predict\` — Single vehicle estimated advertised price + 70% test-error band
- \`POST /curve\` — Price curve across mileage or model years
- \`GET /ui\` — Lightweight Gradio status and smoke-test panel
- \`GET /docs\` — Interactive OpenAPI documentation

## Environment Variables

- \`CORS_ORIGINS\`: Comma-separated list of allowed frontend origins (e.g. \`https://your-app.vercel.app\`). Trailing slashes are stripped automatically.
- \`RATE_LIMIT_ENABLED\`: \`true\` by default behind Hugging Face's reverse proxy.

## Attribution

Data derived from [KTHESAT/usa-used-car-market-cars-com](https://huggingface.co/datasets/KTHESAT/usa-used-car-market-cars-com) by AutoMarketAPI (KTHESAT STUDIO), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Raw VINs and seller ZIP codes are never logged, stored, or exposed.
EOF

echo ""
echo "Staged files:"
find "${OUT_DIR}" -type f | sort | sed "s|${OUT_DIR}/|  |"
echo ""
echo "Total staged size: $(du -sh "${OUT_DIR}" | cut -f1)"
