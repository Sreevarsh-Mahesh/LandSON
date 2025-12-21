# Backend Dockerfile for Land Deed OCR System
# Optimized for Hugging Face Spaces FREE TIER (Non-root user + Port 7860)
FROM python:3.11-slim

# Install system dependencies including Tamil language support
RUN apt-get update && apt-get install -y \
    tesseract-ocr \
    tesseract-ocr-eng \
    tesseract-ocr-tam \
    libgl1 \
    libglib2.0-0 \
    libsm6 \
    libxext6 \
    libxrender-dev \
    libgomp1 \
    poppler-utils \
    curl \
    && rm -rf /var/lib/apt/lists/*

# Create a non-root user (Hugging Face Spaces requirement)
RUN useradd -m -u 1000 user
USER user
ENV HOME=/home/user \
    PATH=/home/user/.local/bin:$PATH

WORKDIR $HOME/app

# Create uploads directory with permissions
RUN mkdir -p $HOME/app/uploads && chmod 777 $HOME/app/uploads

# Copy requirements first for caching
COPY --chown=user backend/requirements.txt .

# Install Python dependencies (no cache to reduce image size)
RUN pip install --no-cache-dir -r requirements.txt

# Pre-download EasyOCR models during build (smaller, faster)
# BERT NER will be loaded lazily on first request
RUN python -c "import easyocr; reader = easyocr.Reader(['en'], gpu=False, verbose=True); print('EasyOCR models downloaded')"

# Copy application code
COPY --chown=user backend/ .

# Expose port 7860 for Hugging Face Spaces
EXPOSE 7860

# Health check (longer start period for lazy model loading)
HEALTHCHECK --interval=30s --timeout=10s --start-period=300s --retries=3 \
    CMD curl -f http://localhost:7860/ || exit 1

# Run application on port 7860
# BERT NER model will download on first request (~30 seconds one-time delay)
CMD ["uvicorn", "app:app", "--host", "0.0.0.0", "--port", "7860"]
