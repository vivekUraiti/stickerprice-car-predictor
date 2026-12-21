FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PYTHONPATH=/app \
    PORT=8000

WORKDIR /app

# libgomp1 is required by LightGBM on Debian/Linux
RUN apt-get update && apt-get install -y --no-install-recommends libgomp1 \
    && rm -rf /var/lib/apt/lists/*

COPY api/requirements.txt /app/api/requirements.txt
RUN pip install --no-cache-dir -r /app/api/requirements.txt

COPY ml/__init__.py /app/ml/__init__.py
COPY ml/features.py /app/ml/features.py
COPY ml/us /app/ml/us
COPY ml/ru/__init__.py /app/ml/ru/__init__.py
COPY ml/ru/features.py /app/ml/ru/features.py
COPY ml/ru/*.json /app/ml/ru/
COPY ml/ru/model_ru.joblib /app/ml/ru/model_ru.joblib
COPY api/__init__.py /app/api/__init__.py
COPY api/main.py /app/api/main.py
COPY api/app /app/api/app

EXPOSE 8000

CMD ["sh", "-c", "uvicorn api.main:app --host 0.0.0.0 --port ${PORT:-8000} --proxy-headers --forwarded-allow-ips=*"]
