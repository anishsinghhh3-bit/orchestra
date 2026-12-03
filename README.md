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

## Hosted workspaces

The production studio uses a private guest workspace for each browser and site address.
Bookmark the same website and export ZIPs of finished projects. Clearing site data
removes the workspace access token. Projects are stored in Supabase, including source
files required to export them after a Render restart. Existing local studio projects
stay local. The QA sandbox on Render is temporary.

Migration `supabase/migrations/002_private_workspaces.sql` creates the guest workspace
table and row policies. The backend forwards the browser's workspace token to the
database over HTTPS and uses a publishable key. The production defaults refer to
the Orchestra project. Set ORCHESTRA_DATABASE_URL and ORCHESTRA_DATABASE_PUBLISHABLE_KEY
together to use a different project. Provider keys are optional. Without them the
studio uses its built-in generator.
