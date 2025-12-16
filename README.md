---
title: LandSon
emoji: "\U0001F4C4"
colorFrom: blue
colorTo: green
sdk: docker
app_port: 7860
pinned: false
---

# Tamil Nadu Land Deed OCR System

AI-powered OCR system for extracting structured JSON data from Tamil Nadu land documents.

## Features

- Bilingual OCR: Supports Tamil + English text extraction
- Tamil Nadu Specific: Extracts Survey Number, Patta, Village, Taluk, District
- Sale Deed Fields: Vendor/Vendee details, boundaries, consideration amount
- JSON Export: Structured data for integration

## How to Run Locally

```bash
docker-compose up --build
```

Open http://localhost:3000

## License

MIT
