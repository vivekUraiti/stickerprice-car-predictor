# StickerPrice — Dual-Market (USA + Russia) Used Car Price Predictor

StickerPrice estimates the advertised price of used cars across two isolated country markets—**USA (`$ USD`, `miles`)** and **Russia (`₽ RUB`, `km`)**—with separate LightGBM models, feature pipelines, strict Pydantic validation (`extra="forbid"`), and distinct editorial layouts:

- **USA Market — American Monroney Window Sticker:** LightGBM (`1,000` trees, `17` features, `CAR_YEAR = 2026`) trained on Cars.com listings.
- **Russia Market — Technical Spec Passport (ПТС Editorial):** LightGBM (`2,000` trees, `23` features, `2025-06-01` benchmark) trained on Drom.ru listings (`2007–2025`).

## Verified Model Performance

| Market | Dataset (Cleaned Rows) | Model | Test R² | Test MAE | Test RMSE | MdAPE |
| --- | --- | --- | --- | --- | --- | --- |
| **USA** (`USD`, `mi`) | Cars.com (`834,590`) | LightGBM (`1,000` trees) | `0.9670` | `$2,257` | `$4,361` | — |
| **Russia** (`RUB`, `km`) | Drom.ru (`11.76M`) | LightGBM (`2,000` trees) | `0.9598` | `₽79,361` | `₽213,603` | `9.54%` |

## Live Links

- **Web App:** https://stickercarprice.netlify.app
- **API Health:** https://vivuraitu-stickerprice-api.hf.space/health

## Tech Stack

- **Frontend:** Next.js 15 (App Router, TypeScript, Tailwind CSS, Motion, Lenis desktop smooth scroll, Recharts, optional Three.js / R3F)
- **Backend:** FastAPI, Pydantic v2 (`extra="forbid"` market isolation), Uvicorn, SlowAPI
- **Machine Learning:** LightGBM (`4.6.0`), scikit-learn (`1.6.1`), pandas, NumPy (Python 3.12)
- **Hosting:** Netlify (`/web`) and Hugging Face Spaces (`/api`)

## Project Structure

```text
.
├── web/        # Next.js Dual-Market frontend (?market=us | ?market=ru)
├── api/        # FastAPI service (/api/us/*, /api/ru/*, /health) & pytest suite
└── ml/
    ├── us/     # Isolated USA Cars.com pipeline & JSON artifacts
    └── ru/     # Isolated Russia Drom.ru pipeline, read-only evaluator & JSON artifacts
```

## Quick Start

### 1. Run the API (`/api`)

```bash
PYTHONPATH=. .venv/bin/uvicorn api.app.main:app --host 127.0.0.1 --port 8000
```

### 2. Run the Web App (`/web`)

```bash
cd web
cp ../.env.example .env.local
npm install
npm run dev
```

Open `http://localhost:3000/?market=us` or `http://localhost:3000/?market=ru` (API at `http://127.0.0.1:8000`).

## Dataset Attribution

- **USA Dataset:** [`KTHESAT/usa-used-car-market-cars-com`](https://huggingface.co/datasets/KTHESAT/usa-used-car-market-cars-com) by AutoMarketAPI (KTHESAT STUDIO), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- **Russia Dataset:** [`zavzyatiy/cars_from_drom.ru_archive_2007-2025`](https://huggingface.co/datasets/zavzyatiy/cars_from_drom.ru_archive_2007-2025) (`1_main_info`, 2007–2025), licensed under [GNU LGPL-3.0](https://www.gnu.org/licenses/lgpl-3.0.en.html).

Estimates reflect historical advertised listing prices, never guaranteed transaction prices or appraisals.

## Author

**Vivek Uraiti** — Master's Project in Artificial Intelligence & Big Data Analytics, Novosibirsk State University.
