# container for the fastapi backend (used by cloud run)
FROM python:3.12-slim

WORKDIR /app
ENV PYTHONUNBUFFERED=1

# install dependencies first so docker can cache this layer
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY app ./app

# cloud run tells the container which port to listen on through $PORT (8080 by default)
CMD exec uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8080}
