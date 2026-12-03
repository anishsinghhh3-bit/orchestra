from __future__ import annotations

import json
import os
import threading
from pathlib import Path
from typing import Any

import httpx

from models.schemas import ProjectRecord


class ProjectStore:
    """
    Thread-safe, crash-safe local studio store with optional Supabase REST synchronization.
    Uses atomic temp-file replacement so concurrent writes never corrupt projects.json.
    """

    def __init__(self, data_dir: Path) -> None:
        self.data_dir = data_dir
        self.data_dir.mkdir(parents=True, exist_ok=True)
        self.projects_file = self.data_dir / "projects.json"
        self._lock = threading.Lock()
        if not self.projects_file.exists():
            self.projects_file.write_text("{}", encoding="utf-8")

    def _read_all(self) -> dict[str, Any]:
        with self._lock:
            try:
                return json.loads(self.projects_file.read_text(encoding="utf-8"))
            except Exception:
                return {}

    def _write_all(self, payload: dict[str, Any]) -> None:
        with self._lock:
            tmp_file = self.data_dir / f".projects.{os.getpid()}.tmp"
            tmp_file.write_text(json.dumps(payload, indent=2), encoding="utf-8")
            os.replace(tmp_file, self.projects_file)

    def list_projects(self, user_id: str | None = None) -> list[ProjectRecord]:
        raw = self._read_all()
        records: list[ProjectRecord] = []
        for item in raw.values():
            try:
                records.append(ProjectRecord.model_validate(item))
            except Exception:
                continue
        if user_id:
            records = [r for r in records if r.user_id == user_id or r.user_id == "studio-user"]
        records.sort(key=lambda r: r.updated_at, reverse=True)
        return records

    def get_project(self, project_id: str) -> ProjectRecord | None:
        raw = self._read_all()
        item = raw.get(project_id)
        if not item:
            return None
        return ProjectRecord.model_validate(item)

    def save_project(self, project: ProjectRecord) -> ProjectRecord:
        with self._lock:
            try:
                raw = json.loads(self.projects_file.read_text(encoding="utf-8"))
            except Exception:
                raw = {}
            raw[project.id] = project.model_dump(mode="json")
            tmp_file = self.data_dir / f".projects.{os.getpid()}.tmp"
            tmp_file.write_text(json.dumps(raw, indent=2), encoding="utf-8")
            os.replace(tmp_file, self.projects_file)
        return project

    def delete_project(self, project_id: str) -> bool:
        with self._lock:
            try:
                raw = json.loads(self.projects_file.read_text(encoding="utf-8"))
            except Exception:
                raw = {}
            if project_id in raw:
                del raw[project_id]
                tmp_file = self.data_dir / f".projects.{os.getpid()}.tmp"
                tmp_file.write_text(json.dumps(raw, indent=2), encoding="utf-8")
                os.replace(tmp_file, self.projects_file)
                return True
        return False

    async def sync_to_supabase_if_configured(self, project: ProjectRecord) -> bool:
        supabase_url = os.getenv("SUPABASE_URL") or os.getenv("NEXT_PUBLIC_SUPABASE_URL")
        service_key = os.getenv("SUPABASE_SERVICE_ROLE_KEY")
        if not supabase_url or not service_key:
            return False

        try:
            async with httpx.AsyncClient(timeout=6.0) as client:
                await client.post(
                    f"{supabase_url.rstrip('/')}/rest/v1/projects",
                    headers={
                        "apikey": service_key,
                        "Authorization": f"Bearer {service_key}",
                        "Content-Type": "application/json",
                        "Prefer": "resolution=merge-duplicates",
                    },
                    json={
                        "id": project.id,
                        "user_id": project.user_id,
                        "title": project.title,
                        "prompt": project.idea_prompt,
                        "current_stage": project.current_stage.value,
                        "status": project.status,
                        "customer_supabase_url": project.customer_supabase_url,
                        "tokens_used": project.tokens_used,
                        "cost_cents": project.cost_cents,
                        "version": project.version,
                        "updated_at": project.updated_at,
                    },
                )
            return True
        except Exception:
            return False
