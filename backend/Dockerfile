FROM python:3.12-slim

WORKDIR /app

# Deps first so the layer caches across code changes.
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

EXPOSE 8000

# docker-compose overrides this to run migrations first; this default is here
# so the image is runnable on its own too.
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
