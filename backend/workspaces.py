"""Per-browser workspace identity and durable project records."""
import hashlib
from contextvars import ContextVar

import httpx
from fastapi import HTTPException

from models.schemas import ProjectRecord, ProjectSummary

workspace_token = ContextVar("workspace_token", default="")


def owner_id():
    return hashlib.sha256(workspace_token.get().encode()).hexdigest()


class CloudProjectStore:
    def __init__(self, url, key):
        self.url = url.rstrip("/") + "/rest/v1/orchestra_workspace_projects"
        self.client = httpx.Client(headers={"apikey": key}, timeout=15)

    def _request(self, method, **kwargs):
        headers = {"x-orchestra-workspace": workspace_token.get(),
                   "Prefer": "resolution=merge-duplicates,return=representation"}
        try:
            result = self.client.request(method, self.url, headers=headers, **kwargs)
            result.raise_for_status()
            return result.json()
        except (httpx.HTTPError, ValueError) as exc:
            raise HTTPException(503, "Project storage is unavailable. Please retry.") from exc

    def list_projects(self, user_id=None):
        rows = self._request("GET", params={"select": "record", "order": "record->>updated_at.desc"})
        return [ProjectRecord.model_validate(row["record"]) for row in rows]

    def project_index(self):
        fields = "id,title:record->>title,current_stage:record->>current_stage,version:record->>version,tokens_used:record->>tokens_used,updated_at:record->>updated_at"
        rows = self._request("GET", params={"select": fields, "order": "record->>updated_at.desc,id"})
        return [ProjectSummary.model_validate(row) for row in rows]

    def get_project(self, project_id):
        rows = self._request("GET", params={"select": "record", "id": "eq." + project_id})
        return ProjectRecord.model_validate(rows[0]["record"]) if rows else None

    def save_project(self, project):
        self._request("POST", json={"id": project.id, "owner_id": owner_id(),
                                    "record": project.model_dump(mode="json")})
        return project

    def delete_project(self, project_id):
        return bool(self._request("DELETE", params={"id": "eq." + project_id}))

    async def sync_to_supabase_if_configured(self, project):
        return True
