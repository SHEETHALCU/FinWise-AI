FROM python:3.11-slim AS deps
WORKDIR /app
COPY requirements.txt .
ENV PIP_DEFAULT_TIMEOUT=180
RUN pip install --no-cache-dir --retries 15 -r requirements.txt

FROM deps AS test
COPY app ./app
COPY data ./data
COPY tests ./tests
RUN python -m pytest -q

FROM deps AS runtime
COPY app ./app
COPY data ./data
EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
