import { ProductSpecification, ProjectRecord, ProviderHealth } from "./types";

const API_BASE =
  process.env.NEXT_PUBLIC_ORCHESTRA_API_URL || "http://127.0.0.1:8000";

const REQUEST_TIMEOUT_MS = 120_000;

function workspaceHeaders() {
  let token = localStorage.getItem("orchestra.workspace.v1");
  if (!token || !/^[a-f0-9]{64}$/.test(token)) {
    token = Array.from(crypto.getRandomValues(new Uint8Array(32)), b => b.toString(16).padStart(2, "0")).join("");
    localStorage.setItem("orchestra.workspace.v1", token);
  }
  return { Authorization: `Bearer ${token}` };
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      ...init,
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        ...workspaceHeaders(),
        ...(init?.headers || {}),
      },
    });
    if (!res.ok) {
      const text = await res.text();
      let detail = text;
      try {
        const parsed = JSON.parse(text);
        if (parsed?.detail) {
          detail =
            typeof parsed.detail === "string"
              ? parsed.detail
              : JSON.stringify(parsed.detail);
        }
      } catch {
        // use raw text
      }
      throw new Error(detail || `Request failed with ${res.status}`);
    }
    return (await res.json()) as T;
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new Error("Studio request timed out. Please retry.");
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export const orchestraApi = {
  health: () => request<ProviderHealth>("/health"),
  listProjects: () => request<ProjectRecord[]>("/api/projects"),
  getProject: (id: string) => request<ProjectRecord>(`/api/projects/${id}`),
  deleteProject: (id: string) =>
    request<{ deleted: boolean }>(`/api/projects/${id}`, { method: "DELETE" }),
  createProject: (payload: {
    idea_prompt: string;
    title?: string;
    customer_supabase_url?: string;
    preferred_provider?: string;
  }) =>
    request<ProjectRecord>("/api/projects", {
      method: "POST",
      body: JSON.stringify({
        idea_prompt: payload.idea_prompt,
        title: payload.title || undefined,
        customer_supabase_url: payload.customer_supabase_url || undefined,
        credentials: payload.preferred_provider
          ? { preferred_provider: payload.preferred_provider }
          : undefined,
      }),
    }),
  generatePlan: (id: string) =>
    request<ProjectRecord>(`/api/projects/${id}/plan`, { method: "POST" }),
  updatePlan: (id: string, specification: ProductSpecification) =>
    request<ProjectRecord>(`/api/projects/${id}/plan`, {
      method: "PUT",
      body: JSON.stringify({ specification }),
    }),
  generateDesign: (id: string) =>
    request<ProjectRecord>(`/api/projects/${id}/design`, { method: "POST" }),
  buildAndVerify: (id: string, direction_id: string, preferred_provider?: string) =>
    request<ProjectRecord>(`/api/projects/${id}/build`, {
      method: "POST",
      body: JSON.stringify({
        direction_id,
        credentials: preferred_provider
          ? { preferred_provider }
          : undefined,
      }),
    }),
  iterateProject: (id: string, instruction: string) =>
    request<ProjectRecord>(`/api/projects/${id}/iterate`, {
      method: "POST",
      body: JSON.stringify({ instruction }),
    }),
  async downloadZip(id: string) {
    const response = await fetch(this.exportZipUrl(id), { headers: workspaceHeaders() });
    if (!response.ok) throw new Error("Could not download the project. Please retry.");
    const url = URL.createObjectURL(await response.blob());
    const link = document.createElement("a");
    link.href = url;
    link.download = `orchestra-${id}.zip`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
  },
  exportZipUrl: (id: string) => `${API_BASE}/api/projects/${id}/export`,
};
