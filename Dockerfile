FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    DEBIAN_FRONTEND=noninteractive \
    PORT=8000

RUN apt-get update -qq \
    && apt-get install -y --no-install-recommends gcc libc6-dev flex bison make \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Copy C/Flex/Bison compiler sources, build, and run all 25 baseline tests
COPY Makefile ./
COPY compiler ./compiler
RUN sed -i 's/\r$//' compiler/tests/run_tests.sh \
    && chmod +x compiler/tests/run_tests.sh \
    && make clean \
    && make \
    && make test

# Install FastAPI backend
COPY backend/requirements.txt ./backend/requirements.txt
RUN pip install --no-cache-dir -r backend/requirements.txt

COPY backend ./backend

# Run as non-root user
RUN useradd --create-home --shell /bin/sh appuser \
    && chown -R appuser:appuser /app
USER appuser

ENV VALIDATOR_BIN=/app/compiler/validator

EXPOSE 8000

CMD ["sh", "-c", "uvicorn backend.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
