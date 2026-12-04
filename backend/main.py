from __future__ import annotations

import io
import os
import re
import time
import zipfile
from collections import defaultdict, deque
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, StreamingResponse

from engine.orchestrator import CentralOrchestrator
from engine.sandbox import UUID_PATTERN, sanitize_relative_path
from models.schemas import (
    IterateProjectRequest,
    PlanUpdateRequest,
    ProjectCreateRequest,
    ProjectRecord,
    SelectDesignRequest,
)
from store import ProjectStore
from workspaces import CloudProjectStore, owner_id, workspace_token

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")

app = FastAPI(
    title="ORCHESTRA Studio Engine",
    description="AI Product Studio Orchestrator — Research · Design · Engineering · Quality",
    version="1.0.0",
)

allowed_origins_env = os.getenv(
    "ALLOWED_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000"
)
ALLOWED_ORIGINS = [o.strip() for o in allowed_origins_env.split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization"],
)

# Sliding-window rate limiter for mutating endpoints (protects LLM & disk budgets)
RATE_LIMIT_PER_MIN = int(os.getenv("RATE_LIMIT_PER_MIN", "60"))
_request_windows: dict[str, deque[float]] = defaultdict(deque)


@app.middleware("http")
async def rate_limit_middleware(request: Request, call_next):
    if request.method in ("POST", "PUT", "DELETE"):
        client_ip = request.client.host if request.client else "unknown"
        now = time.monotonic()
        window = _request_windows[client_ip]
        while window and now - window[0] > 60.0:
            window.popleft()
        if len(window) >= RATE_LIMIT_PER_MIN:
            return JSONResponse(
                status_code=429,
                content={"detail": "Rate limit exceeded. Please wait a moment and try again."},
            )
        window.append(now)
    return await call_next(request)


@app.middleware("http")
async def identify_workspace(request: Request, call_next):
    if request.method == "OPTIONS" or not request.url.path.startswith("/api/projects"):
        return await call_next(request)
    auth = request.headers.get("authorization", "")
    if not re.fullmatch(r"Bearer [a-f0-9]{64}", auth):
        return JSONResponse(status_code=401, content={"detail": "A workspace session is required."})
    context = workspace_token.set(auth[7:])
    try:
        response = await call_next(request)
        response.headers["Cache-Control"] = "private, no-store"
        return response
    finally:
        workspace_token.reset(context)


# The publishable key can only access records permitted by database row policies.
cloud_url = os.getenv("ORCHESTRA_DATABASE_URL")
cloud_key = os.getenv("ORCHESTRA_DATABASE_PUBLISHABLE_KEY")
if os.getenv("RENDER") == "true":
    cloud_url = cloud_url or "https://clvjfguickrteusocrua.supabase.co"
    cloud_key = cloud_key or "sb_publishable_nMMKoaSZYCIVsbV4sXnfQQ_clK7zGNj"
store = CloudProjectStore(cloud_url, cloud_key) if cloud_url and cloud_key else ProjectStore(BASE_DIR / "data")
orchestrator = CentralOrchestrator(store=store, sandbox_root=BASE_DIR / "workspace_sandbox")


def _validate_project_id(project_id: str) -> None:
    if not UUID_PATTERN.fullmatch(project_id):
        raise HTTPException(status_code=400, detail="Invalid project identifier")
    if isinstance(store, ProjectStore):
        record = store.get_project(project_id)
        if not record or record.user_id != owner_id():
            raise HTTPException(status_code=404, detail="Project not found")


@app.get("/health")
def health_check():
    return {
        "status": "ok",
        "service": "orchestra-engine",
        "providers_configured": {
            "openrouter": bool(os.getenv("OPENROUTER_API_KEY")),
            "gemini": bool(os.getenv("GEMINI_API_KEY")),
            "groq": bool(os.getenv("GROQ_API_KEY")),
            "apinex": bool(os.getenv("APINEX_API_KEY")),
            "supabase": isinstance(store, CloudProjectStore) or bool(os.getenv("SUPABASE_URL") and os.getenv("SUPABASE_SERVICE_ROLE_KEY")),
        },
    }


@app.get("/api/projects", response_model=list[ProjectRecord])
def list_projects(user_id: str | None = None):
    return [orchestrator.refresh_legacy_storefront(project) for project in store.list_projects(user_id=owner_id())]


@app.get("/api/projects/{project_id}", response_model=ProjectRecord)
def get_project(project_id: str):
    _validate_project_id(project_id)
    project = store.get_project(project_id)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    return orchestrator.refresh_legacy_storefront(project)


@app.delete("/api/projects/{project_id}")
def delete_project(project_id: str):
    _validate_project_id(project_id)
    deleted = store.delete_project(project_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Project not found")
    orchestrator.sandbox.cleanup_sandbox(project_id)
    return {"deleted": True}


@app.post("/api/projects", response_model=ProjectRecord)
async def create_project(req: ProjectCreateRequest):
    return await orchestrator.start_project(req.model_copy(update={"user_id": owner_id()}))


@app.post("/api/projects/{project_id}/plan", response_model=ProjectRecord)
async def generate_plan(project_id: str):
    _validate_project_id(project_id)
    try:
        return await orchestrator.approve_research_and_plan(project_id)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc))


@app.put("/api/projects/{project_id}/plan", response_model=ProjectRecord)
def update_plan(project_id: str, req: PlanUpdateRequest):
    _validate_project_id(project_id)
    try:
        return orchestrator.update_specification(project_id, req.specification)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc))


@app.post("/api/projects/{project_id}/design", response_model=ProjectRecord)
async def generate_design(project_id: str):
    _validate_project_id(project_id)
    try:
        return await orchestrator.approve_plan_and_generate_design(project_id)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc))


@app.post("/api/projects/{project_id}/build", response_model=ProjectRecord)
async def build_and_verify(project_id: str, req: SelectDesignRequest):
    _validate_project_id(project_id)
    try:
        return await orchestrator.approve_design_and_engineer(
            project_id, req.direction_id, req.credentials
        )
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc))


@app.post("/api/projects/{project_id}/iterate", response_model=ProjectRecord)
async def iterate_project(project_id: str, req: IterateProjectRequest):
    _validate_project_id(project_id)
    try:
        return await orchestrator.iterate_project(project_id, req.instruction, req.credentials)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@app.get("/api/projects/{project_id}/export")
def export_project_zip(project_id: str):
    _validate_project_id(project_id)
    project = store.get_project(project_id)
    if not project or not project.files:
        raise HTTPException(status_code=404, detail="No generated files available for export")

    buf = io.BytesIO()
    with zipfile.ZipFile(buf, mode="w", compression=zipfile.ZIP_DEFLATED) as zf:
        for gf in project.files:
            try:
                safe_path = sanitize_relative_path(gf.path)
            except ValueError:
                continue
            zf.writestr(safe_path, gf.content)
        if project.design_bundle and project.design_bundle.constitution:
            zf.writestr(
                "design-constitution.json",
                project.design_bundle.constitution.model_dump_json(indent=2),
            )
    buf.seek(0)
    safe_slug = re.sub(r"[^a-z0-9-]+", "-", project.title.lower()).strip("-") or "orchestra-app"
    filename = f"{safe_slug}-orchestra.zip"
    return StreamingResponse(
        buf,
        media_type="application/zip",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
