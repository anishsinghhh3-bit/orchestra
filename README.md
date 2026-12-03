# ORCHESTRA — AI Product Studio

> **Research deeply. Design beautifully. Engineer intelligently.**

## Architecture
- `frontend/`: Next.js 15, React 19, TypeScript, Tailwind CSS v4, Radix UI primitives, Motion for React, Lottie (`lottie-react`), Supabase SSR client.
- `backend/`: Python FastAPI, Pydantic, Central Orchestrator coordinating 7 logical departments, Multi-Model Router (OpenRouter, Google Gemini, Groq, APInex + Studio fallback), and Isolated Sandbox QA verifier.
- `supabase/migrations/001_orchestra_schema.sql`: Platform PostgreSQL schema with strict Row Level Security (`TO authenticated` + `(select auth.uid()) = user_id`), storage bucket, and real-time agent events table.

## Running Locally
1. Backend:
   ```powershell
   cd backend
   uvicorn main:app --host 127.0.0.1 --port 8000
   ```
2. Frontend:
   ```powershell
   cd frontend
   npm run dev
   ```
3. Open `http://localhost:3000`.
