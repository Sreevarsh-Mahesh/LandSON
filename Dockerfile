# Backend Dockerfile for Land Deed OCR System (Tamil Nadu / India)
# Optimized for Hugging Face Spaces (Non-root user + Port 7860)
FROM python:3.11-slim

# Install system dependencies including Tamil language support
RUN apt-get update && apt-get install -y \
    tesseract-ocr \
    tesseract-ocr-eng \
    tesseract-ocr-tam \
    libgl1-mesa-glx \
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

# Install Python dependencies
RUN pip install --no-cache-dir -r requirements.txt

# Download EasyOCR models during build (English + Tamil)
# This will save them to /home/user/.EasyOCR
RUN python -c "import easyocr; easyocr.Reader(['en', 'ta'], gpu=False)"

# Download spaCy model
RUN python -m spacy download en_core_web_sm || echo "Spacy model optional"

# Copy application code
COPY --chown=user backend/ .

# Expose port 7860 for Hugging Face Spaces
EXPOSE 7860

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=60s --retries=3 \
    CMD curl -f http://localhost:7860/ || exit 1

# Run application on port 7860
CMD ["uvicorn", "app:app", "--host", "0.0.0.0", "--port", "7860"]
