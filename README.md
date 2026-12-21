# StickerPrice — Used Car Price Predictor

StickerPrice estimates the advertised price of used cars in the United States from vehicle specs, mileage, and equipment, presenting each valuation as an interactive Monroney-style window sticker. Under the hood, a LightGBM regression pipeline trained on cleaned Cars.com listings serves real-time predictions and depreciation curves through FastAPI to a Next.js frontend.

## Live Links

- **Web App:** https://stickercarprice.netlify.app
- **API Health:** https://vivuraitu-stickerprice-api.hf.space/health

## Tech Stack

- **Frontend:** Next.js 15 (App Router, TypeScript, Tailwind CSS, Motion, Recharts)
- **Backend:** FastAPI, Pydantic v2, Uvicorn, SlowAPI
- **Machine Learning:** LightGBM, scikit-learn, pandas, NumPy (Python 3.12)
- **Hosting:** Netlify (`/web`) and Hugging Face Spaces (`/api`)

## Project Structure

```text
.
├── web/        # Next.js frontend application
├── api/        # FastAPI inference service & pytest suite
└── ml/         # Feature engineering, training pipeline & JSON artifacts
```

## Quick Start

### 1. Run the API (`/api`)

```bash
uv venv .venv --python 3.12
uv pip install --python .venv/bin/python -r ml/requirements.txt -r api/requirements.txt
PYTHONPATH=. .venv/bin/uvicorn api.app.main:app --reload --port 8000
```

### 2. Run the Web App (`/web`)

```bash
cd web
cp ../.env.example .env.local
npm install
npm run dev
```

Open `http://localhost:3000` (with the API running at `http://localhost:8000`).

## Dataset Attribution

Model statistics and training features are derived from [`KTHESAT/usa-used-car-market-cars-com`](https://huggingface.co/datasets/KTHESAT/usa-used-car-market-cars-com) by AutoMarketAPI (KTHESAT STUDIO), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Estimates reflect historical advertised listing prices, not guaranteed sale prices.

## Author

**Vivek Uraiti** — Master's Project in Artificial Intelligence & Big Data Analytics, Novosibirsk State University.
