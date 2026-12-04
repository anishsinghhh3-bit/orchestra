import { ProductSpecification, ProjectRecord, ProjectSummary, ProviderHealth, StorefrontProductEdit } from "./types";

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
      let detail: string | undefined;
      try {
        const body: {detail?: string | {msg?: string}[]} = await res.json();
        if (typeof body?.detail === "string") detail = body.detail;
        if (Array.isArray(body?.detail)) detail = body.detail.map(item => item.msg).filter(Boolean).join(". ");
      } catch {
        // Some gateway responses have no JSON body.
      }
      if (res.status === 429) {
        const seconds = res.headers.get("Retry-After");
        throw new Error(seconds ? `Too many requests. Try again in about ${seconds} seconds.` : "Too many requests. Try again in a minute.");
      }
      if (res.status >= 500 && !detail) detail = "The studio is temporarily unavailable. Please retry.";
      throw new Error(detail || `Request failed with ${res.status}`);
    }
    return (await res.json()) as T;
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new Error("Studio request timed out. Please retry.");
    }
    if (err instanceof TypeError) throw new Error("Could not reach Orchestra. Check your connection and try again.");
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export type BuildConnection = { provider: "groq" | "gemini"; key: string };

function buildCredentials(connection?: BuildConnection | null) {
  if (!connection) return undefined;
  return connection.provider === "groq"
    ? { preferred_provider: "groq", groq_api_key: connection.key }
    : { preferred_provider: "gemini", gemini_api_key: connection.key };
}

export const orchestraApi = {
  health: () => request<ProviderHealth>("/health"),
  listProjects: () => request<ProjectRecord[]>("/api/projects"),
  projectIndex: () => request<ProjectSummary[]>("/api/projects/index"),
  getProject: (id: string) => request<ProjectRecord>(`/api/projects/${id}`),
  deleteProject: (id: string) =>
    request<{ deleted: boolean }>(`/api/projects/${id}`, { method: "DELETE" }),
  createProject: (payload: {
    request_id?: string;
    idea_prompt: string;
    title?: string;
    customer_supabase_url?: string;
    preferred_provider?: string;
  }) =>
    request<ProjectRecord>("/api/projects", {
      method: "POST",
      body: JSON.stringify({
        request_id: payload.request_id,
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
  buildAndVerify: (id: string, direction_id: string, connection?: BuildConnection | null, rebuild = false, version?: number) =>
    request<ProjectRecord>(`/api/projects/${id}/build`, {
      method: "POST",
      body: JSON.stringify({
        direction_id,
        rebuild,
        version,
        credentials: buildCredentials(connection),
      }),
    }),
  updateStorefront: (id: string, version: number, products: StorefrontProductEdit[]) =>
    request<ProjectRecord>(`/api/projects/${id}/storefront`, {
      method: "PUT",
      body: JSON.stringify({ version, products }),
    }),
  iterateProject: (id: string, instruction: string, connection?: BuildConnection | null) =>
    request<ProjectRecord>(`/api/projects/${id}/iterate`, {
      method: "POST",
      body: JSON.stringify({ instruction, credentials: buildCredentials(connection) }),
    }),
  async downloadZip(id: string) {
    const response = await fetch(this.exportZipUrl(id), {
      headers: workspaceHeaders(),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!response.ok) throw new Error("Could not download the project. Please retry.");
    const disposition = response.headers.get("Content-Disposition");
    const filename = disposition?.match(/filename="([a-z0-9-]+\.zip)"/i)?.[1];
    const url = URL.createObjectURL(await response.blob());
    const link = document.createElement("a");
    link.href = url;
    link.download = filename || `orchestra-${id}.zip`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
  },
  exportZipUrl: (id: string) => `${API_BASE}/api/projects/${id}/export`,
};
