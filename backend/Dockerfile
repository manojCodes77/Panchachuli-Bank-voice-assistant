FROM python:3.11-slim
COPY --from=ghcr.io/astral-sh/uv:0.13.4 /uv /bin/
WORKDIR /code
COPY pyproject.toml uv.lock ./
RUN uv sync --locked --no-dev --no-install-project
COPY app app
USER nobody
# One process only: OTPs and recent conversations are kept in its memory.
CMD [".venv/bin/uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
