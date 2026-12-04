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
stay local. Source checks inspect the generated files directly. The hosted app does not execute user exports.

Migration `supabase/migrations/002_private_workspaces.sql` creates the guest workspace
table and row policies. The backend forwards the browser's workspace token to the
database over HTTPS and uses a publishable key. The production defaults refer to
the Orchestra project. Set ORCHESTRA_DATABASE_URL and ORCHESTRA_DATABASE_PUBLISHABLE_KEY
together to use a different project. Provider keys are optional. Without them the
studio uses its built-in generator.


## Public demos and release checks

The storefront editor can create a snapshot link. The catalog and project title are in
the URL's fragment, so visitors can use the demo without a guest workspace token or
a connection to the Orchestra API. A link keeps the version it was created from.
Share only catalog information you want a recipient to see. Demo checkout takes
no payment or address. Open /demo on the studio site to try the built-in example.

The cloud project index sends names, stages, and versions. The studio loads source
files only when opening a project. The original full-record list remains available
for API clients.

The Verify exported application workflow builds and exercises both starter exports
across three viewport widths. Run it before changing a generator. Hosted workspaces
still use browser credentials. Production accounts and online card checkout require
separate integrations.


## Workflow generation

New inventory, appointment, and client projects build an interactive app. The studio
loads the exact exported document in a restricted frame. Forms, relations, search,
CSV export, record actions, and uniqueness rules come from a checked blueprint.
The preview and exported app keep separate records in browser storage.

Connect a Groq or Gemini key in Studio settings to generate custom collections and
change an app through instructions. A key is kept in the studio tab for that session
and the backend sends it only to the selected provider. Invalid blueprints get one
repair attempt. Changes preserve existing field identifiers and types. The runtime
has no model-authored scripts, server credentials, or arbitrary dependencies.

Use **Rebuild app** on old deliveries to replace their sample output. Shared data,
sign-in for generated apps, card payments, and other server integrations are
separate from the generated browser workflow.
