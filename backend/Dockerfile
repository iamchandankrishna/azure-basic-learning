FROM python:3.11-alpine3.23

ENV TRIVY_DISABLE_VEX_NOTICE=true

WORKDIR /app

COPY pyproject.toml uv.lock ./
RUN apk upgrade --no-cache \
    && pip install --upgrade --no-cache-dir pip uv \
    && pip uninstall -y setuptools wheel jaraco.context \
    && rm -rf /usr/local/lib/python3.11/site-packages/setuptools-*.dist-info \
        /usr/local/lib/python3.11/site-packages/wheel-*.dist-info \
        /usr/local/lib/python3.11/site-packages/jaraco.context-*.dist-info \
        /usr/local/lib/python3.11/site-packages/setuptools \
        /usr/local/lib/python3.11/site-packages/wheel \
        /usr/local/lib/python3.11/site-packages/jaraco/context \
    && pip install --force-reinstall --no-cache-dir setuptools==78.1.1 wheel==0.46.2 jaraco.context==6.1.0 \
    && uv sync --frozen --no-dev

COPY app ./app
COPY alembic ./alembic
COPY alembic.ini ./

EXPOSE 8000

CMD ["uv", "run", "uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
