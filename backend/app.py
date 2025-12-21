"""
Land Deed OCR System - FastAPI Backend
Main application with REST API endpoints for document processing.
"""

import os
import uuid
import asyncio
from datetime import datetime
from typing import Dict, Optional
from pathlib import Path

from fastapi import FastAPI, UploadFile, File, HTTPException, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel

from preprocessor import DocumentPreprocessor
from ocr_engine import OCREngine
from entity_extractor import EntityExtractor


# Initialize components
preprocessor = DocumentPreprocessor(dpi=300)
ocr_engine = OCREngine(languages=['en', 'ta'])
entity_extractor = EntityExtractor()

# Job storage (use Redis in production)
jobs: Dict[str, dict] = {}

# FastAPI app
app = FastAPI(
    title="Land Deed OCR System",
    description="AI-powered OCR for extracting structured data from land deed documents",
    version="1.0.0"
)

# CORS for frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Configure for production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Pydantic models
class JobStatus(BaseModel):
    job_id: str
    status: str  # pending, processing, completed, failed
    progress: int  # 0-100
    created_at: str
    completed_at: Optional[str] = None
    error: Optional[str] = None


class ProcessingResult(BaseModel):
    job_id: str
    status: str
    result: Optional[dict] = None
    processing_time_ms: Optional[int] = None


# Allowed file types
ALLOWED_EXTENSIONS = {'.pdf', '.png', '.jpg', '.jpeg', '.tiff', '.tif', '.bmp'}
MAX_FILE_SIZE = 50 * 1024 * 1024  # 50MB


def is_allowed_file(filename: str) -> bool:
    """Check if file extension is allowed."""
    ext = Path(filename).suffix.lower()
    return ext in ALLOWED_EXTENSIONS


async def process_document(job_id: str, file_bytes: bytes, filename: str):
    """
    Background task to process document through OCR pipeline.
    """
    try:
        start_time = datetime.now()
        
        # Update status
        jobs[job_id]['status'] = 'processing'
        jobs[job_id]['progress'] = 10
        
        # Step 1: Preprocess document
        jobs[job_id]['progress'] = 20
        processed_images = preprocessor.process(file_bytes, filename)
        
        if not processed_images:
            raise ValueError("No images could be extracted from document")
        
        # Step 2: OCR extraction
        jobs[job_id]['progress'] = 40
        all_results = []
        for i, image in enumerate(processed_images):
            results = ocr_engine.extract(image, use_fallback=True)
            all_results.extend(results)
            jobs[job_id]['progress'] = 40 + int(30 * (i + 1) / len(processed_images))
        
        # Step 3: Get full text
        jobs[job_id]['progress'] = 75
        full_text = ocr_engine.get_full_text(all_results)
        
        if not full_text.strip():
            raise ValueError("No text could be extracted from document")
        
        # Step 4: Entity extraction
        jobs[job_id]['progress'] = 85
        extracted_data = entity_extractor.extract(full_text)
        
        # Step 5: Convert to JSON
        jobs[job_id]['progress'] = 95
        result_json = entity_extractor.to_json(extracted_data, raw_text=full_text)
        
        # Calculate processing time
        end_time = datetime.now()
        processing_time = int((end_time - start_time).total_seconds() * 1000)
        
        # Complete
        jobs[job_id].update({
            'status': 'completed',
            'progress': 100,
            'completed_at': end_time.isoformat(),
            'result': result_json,
            'processing_time_ms': processing_time,
            'ocr_confidence': ocr_engine.calculate_average_confidence(all_results),
            'page_count': len(processed_images)
        })
        
    except Exception as e:
        jobs[job_id].update({
            'status': 'failed',
            'error': str(e),
            'completed_at': datetime.now().isoformat()
        })


@app.get("/")
async def root():
    """Health check endpoint."""
    return {
        "service": "Land Deed OCR System",
        "status": "healthy",
        "version": "1.0.0"
    }


@app.post("/api/upload", response_model=JobStatus)
async def upload_document(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...)
):
    """
    Upload a land deed document for OCR processing.
    Returns a job ID for tracking progress.
    """
    # Validate file
    if not file.filename:
        raise HTTPException(status_code=400, detail="No filename provided")
    
    if not is_allowed_file(file.filename):
        raise HTTPException(
            status_code=400, 
            detail=f"File type not allowed. Allowed: {', '.join(ALLOWED_EXTENSIONS)}"
        )
    
    # Read file
    file_bytes = await file.read()
    
    if len(file_bytes) > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=400,
            detail=f"File too large. Maximum size: {MAX_FILE_SIZE // (1024*1024)}MB"
        )
    
    if len(file_bytes) == 0:
        raise HTTPException(status_code=400, detail="Empty file")
    
    # Create job
    job_id = str(uuid.uuid4())
    jobs[job_id] = {
        'job_id': job_id,
        'status': 'pending',
        'progress': 0,
        'filename': file.filename,
        'file_size': len(file_bytes),
        'created_at': datetime.now().isoformat()
    }
    
    # Start background processing
    background_tasks.add_task(process_document, job_id, file_bytes, file.filename)
    
    return JobStatus(
        job_id=job_id,
        status='pending',
        progress=0,
        created_at=jobs[job_id]['created_at']
    )


@app.get("/api/status/{job_id}", response_model=JobStatus)
async def get_job_status(job_id: str):
    """Get the status of a processing job."""
    if job_id not in jobs:
        raise HTTPException(status_code=404, detail="Job not found")
    
    job = jobs[job_id]
    return JobStatus(
        job_id=job_id,
        status=job['status'],
        progress=job['progress'],
        created_at=job['created_at'],
        completed_at=job.get('completed_at'),
        error=job.get('error')
    )


@app.get("/api/result/{job_id}", response_model=ProcessingResult)
async def get_result(job_id: str):
    """Get the processing result for a completed job."""
    if job_id not in jobs:
        raise HTTPException(status_code=404, detail="Job not found")
    
    job = jobs[job_id]
    
    if job['status'] == 'pending' or job['status'] == 'processing':
        return ProcessingResult(
            job_id=job_id,
            status=job['status'],
            result=None
        )
    
    if job['status'] == 'failed':
        raise HTTPException(
            status_code=500,
            detail=f"Processing failed: {job.get('error', 'Unknown error')}"
        )
    
    return ProcessingResult(
        job_id=job_id,
        status=job['status'],
        result=job.get('result'),
        processing_time_ms=job.get('processing_time_ms')
    )


@app.delete("/api/job/{job_id}")
async def delete_job(job_id: str):
    """Delete a job and its results."""
    if job_id not in jobs:
        raise HTTPException(status_code=404, detail="Job not found")
    
    del jobs[job_id]
    return {"message": "Job deleted successfully"}


@app.get("/api/jobs")
async def list_jobs(limit: int = 10):
    """List recent jobs."""
    sorted_jobs = sorted(
        jobs.values(),
        key=lambda x: x['created_at'],
        reverse=True
    )[:limit]
    
    return {
        "jobs": [
            {
                "job_id": j['job_id'],
                "filename": j.get('filename'),
                "status": j['status'],
                "created_at": j['created_at']
            }
            for j in sorted_jobs
        ],
        "total": len(jobs)
    }


# ============== ADMIN ENDPOINTS ==============

# Model loading status
model_status = {
    "bert_loaded": False,
    "bert_loading": False,
    "bert_error": None,
    "easyocr_loaded": False
}


@app.get("/api/admin/model-status")
async def get_model_status():
    """
    Check the status of ML models (BERT NER, EasyOCR).
    Use this to verify if models are downloaded before demo.
    """
    # Check if BERT is loaded
    try:
        from ml_extractor import _model_loaded, _ner_pipeline
        model_status["bert_loaded"] = _model_loaded and _ner_pipeline is not None
    except ImportError:
        model_status["bert_loaded"] = False
        model_status["bert_error"] = "ml_extractor module not available"
    
    # Check EasyOCR
    model_status["easyocr_loaded"] = ocr_engine.reader is not None
    
    return {
        "models": {
            "bert_ner": {
                "loaded": model_status["bert_loaded"],
                "loading": model_status["bert_loading"],
                "error": model_status["bert_error"],
                "model_name": "dslim/bert-base-NER",
                "size_mb": 433
            },
            "easyocr": {
                "loaded": model_status["easyocr_loaded"],
                "languages": ["en"],
                "size_mb": 200
            }
        },
        "ready_for_demo": model_status["bert_loaded"] and model_status["easyocr_loaded"]
    }


@app.post("/api/admin/download-models")
async def download_models(background_tasks: BackgroundTasks):
    """
    Trigger download of ML models (BERT NER).
    Call this before demo to pre-warm the models.
    """
    if model_status["bert_loading"]:
        return {"message": "Models are already being downloaded", "status": "loading"}
    
    if model_status["bert_loaded"]:
        return {"message": "Models already loaded", "status": "ready"}
    
    async def load_models():
        model_status["bert_loading"] = True
        model_status["bert_error"] = None
        try:
            # Load BERT NER
            from ml_extractor import get_ner_pipeline
            pipeline = get_ner_pipeline()
            if pipeline:
                model_status["bert_loaded"] = True
            else:
                model_status["bert_error"] = "Pipeline initialization failed"
        except Exception as e:
            model_status["bert_error"] = str(e)
        finally:
            model_status["bert_loading"] = False
    
    background_tasks.add_task(load_models)
    
    return {
        "message": "Model download started",
        "status": "loading",
        "note": "This may take 1-2 minutes. Check /api/admin/model-status for progress."
    }


@app.get("/api/admin/system-info")
async def get_system_info():
    """Get system information for debugging."""
    import sys
    import platform
    
    return {
        "python_version": sys.version,
        "platform": platform.platform(),
        "jobs_in_memory": len(jobs),
        "models": model_status
    }


# Run with: uvicorn app:app --reload --host 0.0.0.0 --port 8000
if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)

