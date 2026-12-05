/**
 * Client for the research-scout backend.
 *
 * The backend researches ideas and stores them for manual review. The saved
 * ideas themselves are read from Supabase through `/api/admin/ideas`, so this
 * client only covers the parts that genuinely live on the backend: the
 * strategist chat and the service health check.
 */

export const BACKEND_URL_ENV = "NEXT_PUBLIC_BACKEND_API_URL";

export type IdeaStatus = "new" | "reviewed" | "rejected" | "building";

/** One real source a scouted idea came from. */
export interface IdeaReference {
  title: string;
  url: string;
}

/** How a scouted tool would be built in the browser. */
export interface ImplementationPlan {
  tech_stack: string;
  inputs: string;
  key_features: string[];
  target_keyword: string;
}

export interface ToolIdea {
  id: string;
  tool_name: string;
  category: string;
  why_trending: string;
  short_description: string;
  estimated_difficulty: "Easy" | "Medium" | "Hard" | string;
  search_volume?: string;
  competition?: string;
  report_details?: {
    search_volume?: string;
    competition?: string;
    target_audience?: string;
    estimated_difficulty?: string;
    references?: IdeaReference[];
    implementation_plan?: ImplementationPlan;
    [key: string]: unknown;
  } | null;
  status: IdeaStatus | string;
  created_at?: string | null;
}

export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}

/** The mode Ultron routed the turn to. */
export type UltronMode =
  | "general_chat"
  | "site_audit"
  | "competitor_compare"
  | "web_research";

export interface ChatResponse {
  reply: string;
  action: "chat" | "web_research" | "competitor_compare" | string;
  mode?: UltronMode | string;
  topic?: string | null;
  target?: string | null;
  ideas: ToolIdea[];
  research?: { sources_count?: number; queries_run?: number };
  context_tool_count?: number;
  pending_action?: { kind: string; id: string; label: string } | null;
}

export class BackendError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "BackendError";
    this.status = status;
  }
}

/** Read and normalise the backend base URL, failing loudly when misconfigured. */
export function getBackendUrl(): string {
  const raw = process.env[BACKEND_URL_ENV];
  if (!raw || !raw.trim()) {
    throw new Error(
      `${BACKEND_URL_ENV} is missing. Add it to .env.local and to the Vercel project environment.`,
    );
  }
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    throw new Error(`${BACKEND_URL_ENV} is not a valid URL: "${raw}"`);
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`${BACKEND_URL_ENV} must use http or https.`);
  }
  return url.toString().replace(/\/$/, "");
}

async function request<T>(path: string, init?: RequestInit, timeoutMs = 15_000): Promise<T> {
  const url = `${getBackendUrl()}${path}`;
  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
      headers: {
        Accept: "application/json",
        ...(init?.body ? { "Content-Type": "application/json" } : {}),
        ...init?.headers,
      },
    });
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new BackendError(`Backend unreachable: ${reason}`, 0);
  }

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new BackendError(
      `Backend returned ${response.status}${detail ? `: ${detail.slice(0, 200)}` : ""}`,
      response.status,
    );
  }

  return (await response.json()) as T;
}

/** Result of one backend health check. */
export interface BackendStatus {
  ok: boolean;
  reachable: boolean;
  detail: string;
  registryTools?: number;
  providers?: Record<string, boolean>;
}

interface RawBackendStatus {
  ok?: boolean;
  registry_tools?: number;
  providers?: Record<string, boolean>;
}

/**
 * Check that the research backend is reachable and configured.
 *
 * `reachable` means "the service answered", so an HTTP error (for example a
 * missing status route on an older deployment) still counts as reachable and
 * must not disable the chat. Only a network-level failure sets it to false.
 */
export function checkBackendStatus(): Promise<BackendStatus> {
  return request<RawBackendStatus>("/api/admin/status", undefined, 8_000).then(
    (payload) => ({
      ok: Boolean(payload.ok),
      reachable: true,
      detail: payload.ok ? "connected" : "not-configured",
      registryTools: payload.registry_tools,
      providers: payload.providers,
    }),
    (error: unknown) => ({
      ok: false,
      reachable: error instanceof BackendError && error.status > 0,
      detail: error instanceof Error ? error.message : String(error),
    }),
  );
}

/**
 * Chat with Ultron.
 *
 * The backend routes the turn itself with its LLM intent router, so `mode` is
 * optional: pass one only when the UI already knows what the owner asked for.
 */
export function chatWithStrategist(
  message: string,
  mode?: UltronMode | "chat" | "research",
  history: ChatTurn[] = [],
): Promise<ChatResponse> {
  return request<ChatResponse>(
    "/api/admin/chat",
    {
      method: "POST",
      body: JSON.stringify({ message, mode: mode ?? null, history }),
    },
    180_000,
  );
}
