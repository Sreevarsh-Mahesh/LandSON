---
title: LandSon
emoji: "📄"
colorFrom: blue
colorTo: green
sdk: docker
app_port: 7860
pinned: false
---

# Indian Land Deed OCR

AI-powered OCR system for extracting structured data from Indian land deeds, sale deeds, patta, chitta, and property documents.

## Features

- **Multi-language OCR** - Supports English and regional language text extraction
- **Smart Entity Extraction** - Automatically detects seller/buyer details, survey numbers, property boundaries, and transaction amounts
- **Structured JSON Output** - Export extracted data in clean JSON format for integration
- **Confidence Scoring** - Each extracted field includes a confidence score
- **Sample Document** - Try the system with a built-in sample document

## Extracted Fields

| Category | Fields |
|----------|--------|
| **Parties** | Seller name, Buyer name, Father's name, Aadhaar, PAN |
| **Location** | District, Taluk, Village |
| **Survey** | Survey number, Subdivision, Patta number, Land extent, Land type |
| **Boundaries** | North, South, East, West |
| **Transaction** | Sale consideration, Market value, Stamp duty, Registration fee |
| **Registration** | Document number, Registration date, Sub-registrar office |

## Quick Start

### Run Locally with Docker

```bash
docker-compose up --build
```

Open http://localhost:3000

### Run Without Docker

**Backend:**
```bash
cd backend
pip install -r requirements.txt
python3 app.py
```

**Frontend:**
```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:3000

## Deployment

- **Backend**: Deploy to Hugging Face Spaces (Docker-based)
- **Frontend**: Deploy to Vercel

See the Hugging Face metadata above for Space configuration.

## Tech Stack

- **Frontend**: Next.js 15, React, TypeScript
- **Backend**: FastAPI, Python 3.11+
- **OCR**: EasyOCR, Tesseract
- **Entity Extraction**: Custom regex patterns

## License

MIT
