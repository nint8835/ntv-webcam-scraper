FROM node:26-alpine AS frontend

WORKDIR /frontend

COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci

COPY frontend/ ./
RUN npm run build

FROM ghcr.io/astral-sh/uv:python3.15-alpine

RUN apk add --no-cache ffmpeg
WORKDIR /app

COPY pyproject.toml uv.lock ./
RUN uv sync --frozen
ENV PATH="/app/.venv/bin:$PATH"
ENV NTVWEBCAMSCRAPER_HOST=0.0.0.0

COPY ntvwebcamscraper/ ntvwebcamscraper/
COPY alembic.ini ./
COPY --from=frontend /frontend/dist frontend/dist

CMD ["python", "-m", "ntvwebcamscraper", "run"]
