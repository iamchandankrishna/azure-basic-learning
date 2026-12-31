FROM python:3.11-alpine3.23

WORKDIR /app

COPY pyproject.toml uv.lock ./
RUN apk upgrade --no-cache \
    && pip install --upgrade --no-cache-dir pip uv \
    && uv sync --frozen --no-dev --inexact \
    && pip uninstall -y setuptools wheel jaraco.context \
    && pip install --upgrade --force-reinstall --no-cache-dir setuptools==84.2.1 wheel==0.46.2 jaraco.context==6.1.0 \
    && uv pip install --python /app/.venv/bin/python --reinstall setuptools==84.2.1 wheel==0.46.2 jaraco.context==6.1.0

COPY app ./app
COPY alembic ./alembic
COPY alembic.ini ./

EXPOSE 8000

CMD ["uv", "run", "uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
