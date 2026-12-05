/**
 * Client for the scouted tool ideas.
 *
 * The ideas live in the Supabase `tool_ideas` table and are read and written
 * through the app's own `/api/admin/ideas` route, which uses the service-role
 * key. That keeps the Saved ideas tab independent from the research backend:
 * the backend only produces ideas, the database stores them.
 *
 * Every request is sent with `cache: "no-store"` so the tab and its counter
 * always show the rows that are in the database right now - never a stale
 * list that would leave the counter at "Saved Research 0".
 */

import type { ToolIdea } from "@/lib/backend-client";

export type { ToolIdea };

export class IdeasClientError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "IdeasClientError";
    this.status = status;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      ...init,
      cache: "no-store",
      credentials: "same-origin",
      headers: {
        Accept: "application/json",
        ...(init?.body ? { "Content-Type": "application/json" } : {}),
        ...init?.headers,
      },
    });
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new IdeasClientError(`Could not reach the dashboard API: ${reason}`, 0);
  }

  const payload = (await response.json().catch(() => null)) as
    | {
        ok?: boolean;
        error?: string;
        ideas?: ToolIdea[];
        idea?: ToolIdea;
        source?: string;
      }
    | null;

  if (!response.ok || !payload?.ok) {
    throw new IdeasClientError(
      payload?.error ?? `The dashboard API returned ${response.status}.`,
      response.status,
    );
  }

  return payload as T;
}

/** Fetch every scouted idea, newest first. */
export async function listIdeas(): Promise<ToolIdea[]> {
  const payload = await request<{ ok: true; ideas: ToolIdea[] }>("/api/admin/ideas");
  return payload.ideas ?? [];
}

/** Update the review status of one idea. */
export async function updateIdeaStatus(
  id: string,
  status: "new" | "reviewed" | "rejected" | "building",
): Promise<ToolIdea> {
  const payload = await request<{ ok: true; idea: ToolIdea }>("/api/admin/ideas", {
    method: "PATCH",
    body: JSON.stringify({ id, status }),
  });
  return payload.idea;
}

/** Permanently remove ideas from the inbox (15 at a time). */
export async function deleteIdeas(ids: string[]): Promise<void> {
  await request<{ ok: true; ids: string[] }>("/api/admin/ideas", {
    method: "DELETE",
    body: JSON.stringify({ ids }),
  });
}

/**
 * Merge freshly saved ideas into the current list.
 *
 * The research response already contains the saved rows, so the counter can
 * move the moment the run finishes. Rows that are already in the list are
 * replaced, and the newest rows stay at the top.
 */
export function mergeIdeas(
  current: ToolIdea[],
  incoming: ToolIdea[],
): ToolIdea[] {
  if (!incoming.length) return current;

  const byId = new Map(current.map((idea) => [idea.id, idea]));
  for (const idea of incoming) {
    if (!idea?.id) continue;
    byId.set(idea.id, { ...byId.get(idea.id), ...idea });
  }

  return [...byId.values()].sort((a, b) => {
    const left = String(a.created_at ?? "");
    const right = String(b.created_at ?? "");
    if (left === right) return 0;
    return left < right ? 1 : -1;
  });
}
