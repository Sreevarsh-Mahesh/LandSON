# Tamil Nadu Land Deed OCR System

தமிழ்நாடு நில ஆவண OCR - AI-powered OCR system for extracting structured JSON data from Tamil Nadu land documents.

## Features

- **Bilingual OCR**: Supports Tamil + English text extraction
- **Tamil Nadu Specific**: Extracts Survey Number, Patta, Village, Taluk, District
- **Sale Deed Fields**: Vendor/Vendee details, boundaries, consideration amount
- **Modern Web UI**: Premium dark theme with Tamil labels
- **JSON Export**: Structured data for integration

## Extracted Fields

| Category | Fields |
|----------|--------|
| **Parties** | Vendor/Vendee names, Father's name, Aadhaar, PAN |
| **Location** | District (மாவட்டம்), Taluk (தாலுகா), Village (கிராமம்) |
| **Survey** | Survey Number (சர்வே எண்), Subdivision, Patta Number (பட்டா எண்) |
| **Property** | Land Extent, Land Type (Nanjai/Punjai), Boundaries (N/S/E/W) |
| **Transaction** | Sale Consideration (₹), Market Value, Stamp Duty, Registration Fee |
| **Registration** | Document No., Dates, Sub-Registrar Office, Book/Page, E.C. Number |

## Quick Start

### Prerequisites

- Python 3.11+
- Node.js 18+
- Tesseract OCR with Tamil (`brew install tesseract tesseract-lang` on macOS)

### Backend Setup

```bash
cd backend
python -m venv venv
source venv/bin/activate
pip install -r requirements.txt
uvicorn app:app --reload --host 0.0.0.0 --port 8000
```

### Frontend Setup

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:3000

## Docker Deployment

```bash
docker-compose up --build
```

## API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/upload` | POST | Upload document for processing |
| `/api/status/{job_id}` | GET | Check processing status |
| `/api/result/{job_id}` | GET | Get extracted JSON data |

## Supported Documents

- Sale Deed (விற்பனை பத்திரம்)
- Gift Deed (தான பத்திரம்)
- Partition Deed (பாகப்பிரிவினை பத்திரம்)
- Patta & Chitta
- Encumbrance Certificate

## License

MIT
