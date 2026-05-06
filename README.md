## logfinal

Next.js frontend + FastAPI backend.

### Frontend (Next.js)

1. Install deps
   - `npm install`
2. Run dev server
   - `npm run dev`
   - App: `http://127.0.0.1:3000`

### Backend (FastAPI)

The repo uses `backend/venv` and `npm run dev:api` to start Uvicorn.

1. Create venv + install requirements (if needed)
   - `cd backend`
   - `python3 -m venv venv`
   - `./venv/bin/pip install -r requirements.txt`
2. Run dev server
   - From repo root: `npm run dev:api`
   - API: `http://127.0.0.1:8000`

### Environment variables

Create a local env file (not committed to Git):

- `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`

Example:

- Copy `.env.example` to `.env.local` and fill in the value.

