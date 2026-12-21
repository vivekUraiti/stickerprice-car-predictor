#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
OUT_DIR="${ROOT_DIR}/deploy/hf-space"

MODEL_SRC="${ROOT_DIR}/ml/us/model_us.joblib"
if [[ ! -f "${MODEL_SRC}" && -f "${ROOT_DIR}/ml/artifacts/model.joblib" ]]; then
  MODEL_SRC="${ROOT_DIR}/ml/artifacts/model.joblib"
fi
if [[ ! -f "${MODEL_SRC}" && -f "${ROOT_DIR}/used_car_price_model.pkl" ]]; then
  MODEL_SRC="${ROOT_DIR}/used_car_price_model.pkl"
fi

if [[ ! -f "${MODEL_SRC}" ]]; then
  echo "ERROR: No USA model artifact found at ml/us/model_us.joblib, ml/artifacts/model.joblib, or used_car_price_model.pkl" >&2
  exit 1
fi

for f in metrics_us.json insights_us.json options_us.json; do
  if [[ ! -f "${ROOT_DIR}/ml/us/${f}" ]]; then
    echo "ERROR: Missing required USA artifact ml/us/${f}" >&2
    exit 1
  fi
done

for f in metrics_ru.json insights_ru.json options_ru.json; do
  if [[ ! -f "${ROOT_DIR}/ml/ru/${f}" ]]; then
    echo "ERROR: Missing required Russia artifact ml/ru/${f}" >&2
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
RU_MODEL_SRC="${ROOT_DIR}/ml/ru/model_ru.joblib"
if [[ ! -f "${RU_MODEL_SRC}" && -f "${ROOT_DIR}/russia_used_car_model.pkl" ]]; then
  RU_MODEL_SRC="${ROOT_DIR}/russia_used_car_model.pkl"
fi
if [[ ! -f "${RU_MODEL_SRC}" ]]; then
  echo "ERROR: No Russian model artifact found at ml/ru/model_ru.joblib or russia_used_car_model.pkl" >&2
  exit 1
fi

mkdir -p "${OUT_DIR}/api/app" "${OUT_DIR}/ml/us" "${OUT_DIR}/ml/ru"

# Copy API source (no tests, no __pycache__, no Dockerfile)
cp "${ROOT_DIR}/api/__init__.py" "${OUT_DIR}/api/__init__.py"
cp "${ROOT_DIR}/api/main.py" "${OUT_DIR}/api/main.py"
cp "${ROOT_DIR}/api/app/"*.py "${OUT_DIR}/api/app/"

# Copy isolated USA and Russia ML feature logic and artifacts (no raw datasets, no notebooks)
cp "${ROOT_DIR}/ml/__init__.py" "${OUT_DIR}/ml/__init__.py"
cp "${ROOT_DIR}/ml/features.py" "${OUT_DIR}/ml/features.py"
cp "${ROOT_DIR}/ml/us/__init__.py" "${OUT_DIR}/ml/us/__init__.py"
cp "${ROOT_DIR}/ml/us/features.py" "${OUT_DIR}/ml/us/features.py"
cp "${MODEL_SRC}" "${OUT_DIR}/ml/us/model_us.joblib"
cp "${ROOT_DIR}/ml/us/metrics_us.json" "${OUT_DIR}/ml/us/metrics_us.json"
cp "${ROOT_DIR}/ml/us/insights_us.json" "${OUT_DIR}/ml/us/insights_us.json"
cp "${ROOT_DIR}/ml/us/options_us.json" "${OUT_DIR}/ml/us/options_us.json"

cp "${ROOT_DIR}/ml/ru/__init__.py" "${OUT_DIR}/ml/ru/__init__.py"
cp "${ROOT_DIR}/ml/ru/features.py" "${OUT_DIR}/ml/ru/features.py"
cp "${ROOT_DIR}/ml/ru/model_ru.joblib" "${OUT_DIR}/ml/ru/model_ru.joblib" 2>/dev/null || cp "${RU_MODEL_SRC}" "${OUT_DIR}/ml/ru/model_ru.joblib"
for rf in metrics_ru.json insights_ru.json options_ru.json; do
  cp "${ROOT_DIR}/ml/ru/${rf}" "${OUT_DIR}/ml/ru/${rf}"
done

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
"""Hugging Face Free Gradio + ZeroGPU Space entrypoint for StickerPrice Dual-Market API.

- Preserves all FastAPI routes: /, /health, /api/us/*, /api/ru/*, legacy /* aliases, and /docs.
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
US_DIR = ROOT_DIR / "ml" / "us"
RU_DIR = ROOT_DIR / "ml" / "ru"

os.environ.setdefault("MODEL_DIR", str(US_DIR))
os.environ.setdefault("RU_MODEL_DIR", str(RU_DIR))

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


with gr.Blocks(title="StickerPrice Dual-Market API") as demo:
    gr.Markdown(
        "# StickerPrice Dual-Market API\n"
        "FastAPI backend for **estimated advertised used-car prices** across **USA (USD, miles)** and **Russia (RUB, km)**.\n\n"
        "- Readiness: `/`, `/health` (`markets.us` & `markets.ru`)\n"
        "- USA endpoints: `/api/us/options`, `/api/us/insights`, `/api/us/metrics`, `/api/us/predict`, `/api/us/curve` (plus legacy root aliases)\n"
        "- Russia endpoints: `/api/ru/options`, `/api/ru/insights`, `/api/ru/metrics`, `/api/ru/predict`, `/api/ru/curve`\n"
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

# StickerPrice Dual-Market API

FastAPI backend serving estimated advertised used-car prices from isolated LightGBM models for the **USA (Cars.com, USD, miles)** and **Russia (Drom.ru, RUB, km)** markets, deployed on a free Hugging Face Gradio + ZeroGPU Space.

## Endpoints

- \`GET /\` — Service metadata and market readiness summary
- \`GET /health\` — Dual-market readiness check (\`markets.us\` and \`markets.ru\`)
- \`GET /api/us/options\`, \`/api/us/insights\`, \`/api/us/metrics\` — USA market metadata & charts
- \`POST /api/us/predict\`, \`/api/us/curve\` — USA price estimate & depreciation curve (legacy root aliases preserved)
- \`GET /api/ru/options\`, \`/api/ru/insights\`, \`/api/ru/metrics\` — Russia market metadata & charts
- \`POST /api/ru/predict\`, \`/api/ru/curve\` — Russia price estimate & depreciation curve
- \`GET /ui\` — Lightweight Gradio status and USA smoke-test panel
- \`GET /docs\` — Interactive OpenAPI documentation

## Environment Variables

- \`CORS_ORIGINS\`: Comma-separated allowed frontend origins (e.g. \`https://stickercarprice.netlify.app,http://localhost:3000\`). Trailing slashes and whitespace are stripped automatically.
- \`RATE_LIMIT_ENABLED\`: \`true\` by default behind Hugging Face's reverse proxy.

## Attribution

- **USA:** [KTHESAT/usa-used-car-market-cars-com](https://huggingface.co/datasets/KTHESAT/usa-used-car-market-cars-com) by AutoMarketAPI (KTHESAT STUDIO), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Raw VINs and seller ZIP codes are never logged, stored, or exposed.
- **Russia:** [zavzyatiy/cars_from_drom.ru_archive_2007-2025](https://huggingface.co/datasets/zavzyatiy/cars_from_drom.ru_archive_2007-2025) (\`1_main_info\`, 2007–2025), licensed under [GNU LGPL-3.0](https://www.gnu.org/licenses/lgpl-3.0.en.html).
EOF

# Strip any bytecode or macOS metadata before staging/uploading
# (When calling HfApi().upload_folder, also pass ignore_patterns=["**/__pycache__/**", "**/*.pyc", "**/.DS_Store"])
cat > "${OUT_DIR}/.gitignore" <<'GITIGNORE'
__pycache__/
*.py[cod]
*$py.class
.pytest_cache/
.DS_Store
GITIGNORE
find "${OUT_DIR}" -name "__pycache__" -type d -exec rm -rf {} + 2>/dev/null || true
find "${OUT_DIR}" \( -name "*.pyc" -o -name "*.pyo" -o -name ".DS_Store" \) -delete 2>/dev/null || true

echo ""
echo "Staged files:"
find "${OUT_DIR}" -type f | sort | sed "s|${OUT_DIR}/|  |"
echo ""
echo "Total staged size: $(du -sh "${OUT_DIR}" | cut -f1)"
