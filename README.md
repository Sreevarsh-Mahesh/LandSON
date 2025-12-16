# Tamil Nadu Land Deed OCR System

தமிழ்நாடு நில ஆவண OCR - AI-powered OCR system for extracting structured JSON data from Tamil Nadu land documents.

## Features

- **Bilingual OCR**: Supports Tamil + English text extraction
- **Tamil Nadu Specific**: Extracts Survey Number, Patta, Village, Taluk, District
- **Sale Deed Fields**: Vendor/Vendee details, boundaries, consideration amount
- **Modern Web UI**: Premium dark theme with Tamil labels
- **JSON Export**: Structured data for integration

---

## 🚀 How to Run Locally

### Option 1: Docker (Recommended)

1. **Start the application**:
   ```bash
   docker-compose up --build
   ```
2. **Open your browser**:
   - Frontend: [http://localhost:3000](http://localhost:3000)
   - Backend Docs: [http://localhost:8000/docs](http://localhost:8000/docs)

### Option 2: Manual Setup

**Backend**:
```bash
cd backend
python -m venv venv
source venv/bin/activate
pip install -r requirements.txt
# Run on port 8000
uvicorn app:app --reload --host 0.0.0.0 --port 8000
```

**Frontend**:
```bash
cd frontend
npm install
npm run dev
# Accessible at http://localhost:3000
```

---

## ☁️ How to Deploy for Free

### 1. Backend: Hugging Face Spaces (Free CPU + 16GB RAM)

This project is optimized for Hugging Face Spaces Docker SDK.

1. Create a new **[Space](https://huggingface.co/spaces)** on Hugging Face.
2. Select **Docker** as the SDK.
3. Choose "Blank" template.
4. **Copy the Clone URL** of your space.
5. Push this code to your Space:
   ```bash
   git remote add space https://huggingface.co/spaces/YOUR_USERNAME/YOUR_SPACE_NAME
   git push space main
   ```
   *(Or connect your GitHub repo directly in Space settings).*

**Capacity**: The free tier provides 2 vCPU and 16GB RAM, which is excellent for OCR tasks.

### 2. Frontend: Vercel

1. Push this code to your GitHub repository.
2. Go to **[Vercel](https://vercel.com)** and "Add New Project".
3. Import your `LandSON` repository.
4. **Configure Project**:
   - **Root Directory**: Select `frontend` (Edit -> Select `frontend`).
   - **Environment Variables**: Add a new variable:
     - Name: `API_URL`
     - Value: `https://YOUR-HF-SPACE-NAME.hf.space` (Process 1 URL)
5. Click **Deploy**.

---

## Extracted Fields

| Category | Fields |
|----------|--------|
| **Parties** | Vendor/Vendee names, Father's name, Aadhaar, PAN |
| **Location** | District (மாவட்டம்), Taluk (தாலுகா), Village (கிராமம்) |
| **Survey** | Survey Number (சர்வே எண்), Subdivision, Patta Number (பட்டா எண்) |
| **Property** | Land Extent, Land Type (Nanjai/Punjai), Boundaries (N/S/E/W) |
| **Transaction** | Sale Consideration (₹), Market Value, Stamp Duty, Registration Fee |
| **Registration** | Document No., Dates, Sub-Registrar Office, Book/Page, E.C. Number |

## License

MIT
