/**
 * Backend API client for calling the FastAPI pipeline endpoints.
 * Used by the admin dashboard to trigger the autoblog pipeline and track runs.
 */

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_API_URL || "http://localhost:8000";

export interface AutoblogRunResult {
  success: boolean;
  tool_slug: string | null;
  stage: string | null;
  score: number | null;
  published: boolean;
  post_id: string | null;
  webhook_triggered: boolean;
  error: string | null;
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(`${BACKEND_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
  });
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.detail || `Request failed with status ${response.status}`);
  }
  return response.json();
}

export async function runAutoblogPipeline(): Promise<AutoblogRunResult> {
  return request<AutoblogRunResult>("/api/pipeline/autoblog/run", {
    method: "POST",
  });
}

export async function runAutoblogDryRun(): Promise<AutoblogRunResult> {
  return request<AutoblogRunResult>("/api/pipeline/autoblog/dry-run", {
    method: "POST",
  });
}

export async function runResearchScout(topic?: string): Promise<{
  success: boolean;
  ideas: Array<Record<string, unknown>>;
  sources_count: number;
  queries_run: number;
  topic: string | null;
}> {
  return request("/api/pipeline/research", {
    method: "POST",
    body: JSON.stringify({ topic }),
  });
}
