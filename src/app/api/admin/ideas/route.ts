import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getBackendUrl } from "@/lib/backend-client";
import type {
  IdeaReference,
  ImplementationPlan,
  ToolIdea,
} from "@/lib/backend-client";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const fetchCache = "force-no-store";

/**
 * The scouted tool ideas live in the Supabase `tool_ideas` table. The admin
 * dashboard reads and writes them directly here, so the Saved Research tab
 * keeps working even when the research backend is slow or restarting.
 *
 * The route never serves a cached response: `dynamic = "force-dynamic"` plus
 * `fetchCache = "force-no-store"` and a `cache: "no-store"` fetch guarantee a
 * fresh read, so the Saved Research count always matches the database.
 *
 * The route reads with the service-role key, so it checks the admin session
 * itself: the proxy matcher skips `/api`, so it cannot protect this route.
 */

const NO_STORE = { "Cache-Control": "no-store" };

/** Whether the request carries a signed-in admin session. */
async function isAuthorised(): Promise<boolean> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.getUser();
    return !error && Boolean(data.user);
  } catch {
    return false;
  }
}

function unauthorised(): NextResponse {
  return NextResponse.json(
    { ok: false, error: "Sign in to the admin workspace to use this route." },
    { status: 401, headers: NO_STORE },
  );
}

const IDEA_COLUMNS =
  "id, tool_name, category, why_trending, short_description, estimated_difficulty, search_volume, competition, report_details, status, created_at";

const IDEA_STATUSES = new Set(["new", "reviewed", "rejected", "building"]);

function normalizeReferences(value: unknown): IdeaReference[] {
  if (!Array.isArray(value)) return [];
  const references: IdeaReference[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== "object") continue;
    const record = entry as Record<string, unknown>;
    const url = typeof record.url === "string" ? record.url.trim() : "";
    if (!url || !/^https?:\/\//i.test(url)) continue;
    const title =
      typeof record.title === "string" && record.title.trim()
        ? record.title.trim()
        : url;
    references.push({ title: title.slice(0, 200), url: url.slice(0, 500) });
  }
  return references.slice(0, 6);
}

function normalizePlan(value: unknown): ImplementationPlan | undefined {
  if (!value || typeof value !== "object") return undefined;
  const record = value as Record<string, unknown>;
  const features = Array.isArray(record.key_features)
    ? record.key_features
        .filter((feature): feature is string => typeof feature === "string")
        .map((feature) => feature.trim().slice(0, 160))
        .filter(Boolean)
        .slice(0, 6)
    : [];

  const plan: ImplementationPlan = {
    tech_stack:
      typeof record.tech_stack === "string"
        ? record.tech_stack.trim().slice(0, 240)
        : "",
    inputs:
      typeof record.inputs === "string"
        ? record.inputs.trim().slice(0, 240)
        : "",
    key_features: features,
    target_keyword:
      typeof record.target_keyword === "string"
        ? record.target_keyword.trim().slice(0, 120)
        : "",
  };

  if (!plan.tech_stack && !plan.inputs && !plan.key_features.length) {
    return undefined;
  }
  return plan;
}

function normalizeIdea(row: Record<string, unknown>): ToolIdea {
  const details =
    row.report_details && typeof row.report_details === "object"
      ? (row.report_details as Record<string, unknown>)
      : {};

  const pick = (key: string, fallback: string) => {
    const value = row[key];
    if (typeof value === "string" && value.trim()) return value.trim();
    const nested = details[key];
    if (typeof nested === "string" && nested.trim()) return nested.trim();
    return fallback;
  };

  const plan = normalizePlan(details.implementation_plan);

  return {
    id: String(row.id ?? ""),
    tool_name: String(row.tool_name ?? ""),
    category: String(row.category ?? ""),
    why_trending: String(row.why_trending ?? ""),
    short_description: String(row.short_description ?? ""),
    estimated_difficulty: pick("estimated_difficulty", "Medium"),
    search_volume: pick("search_volume", "N/A"),
    competition: pick("competition", "N/A"),
    report_details: {
      ...details,
      search_volume: pick("search_volume", "N/A"),
      competition: pick("competition", "N/A"),
      target_audience: pick("target_audience", "General browser users"),
      estimated_difficulty: pick("estimated_difficulty", "Medium"),
      references: normalizeReferences(details.references),
      implementation_plan: plan,
    },
    status: String(row.status ?? "new"),
    created_at: typeof row.created_at === "string" ? row.created_at : null,
  };
}

/** Read the ideas straight from Supabase with the service-role key. */
async function readFromSupabase(): Promise<ToolIdea[]> {
  const supabase = await createAdminClient();
  const { data, error } = await supabase
    .from("tool_ideas")
    .select(IDEA_COLUMNS)
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(error.message);
  }

  return (data ?? []).map((row) => normalizeIdea(row as Record<string, unknown>));
}

/**
 * Read the ideas through the research backend.
 *
 * The backend already holds a service-role key, so this path keeps the Saved
 * Research tab working when the deployment is missing the frontend secret
 * key. Without it the tab used to sit at "Saved Research 0" even though the
 * agent had saved ideas.
 */
async function readFromBackend(): Promise<ToolIdea[]> {
  const base = getBackendUrl();
  const response = await fetch(`${base}/api/admin/ideas`, {
    cache: "no-store",
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(15_000),
  });

  if (!response.ok) {
    throw new Error(`The research backend returned ${response.status}.`);
  }

  const payload = (await response.json()) as unknown;
  const rows = Array.isArray(payload)
    ? payload
    : Array.isArray((payload as { ideas?: unknown[] } | null)?.ideas)
      ? (payload as { ideas: unknown[] }).ideas
      : [];

  return rows.map((row) => normalizeIdea(row as Record<string, unknown>));
}

/** GET /api/admin/ideas - every idea, newest first. */
export async function GET() {
  if (!(await isAuthorised())) {
    return unauthorised();
  }

  const attempts: string[] = [];
  let supabaseIdeas: ToolIdea[] | null = null;

  if (isSupabaseConfigured()) {
    try {
      const ideas = await readFromSupabase();
      if (ideas.length) {
        return NextResponse.json(
          { ok: true, ideas, source: "supabase" },
          { status: 200, headers: { "Cache-Control": "no-store" } },
        );
      }
      // An empty read is not proof that the inbox is empty: with RLS enabled
      // on `tool_ideas`, a non-service-role client gets 200 + [] instead of an
      // error. Fall through to the backend, which holds the rows it just saved.
      supabaseIdeas = ideas;
      attempts.push("supabase: returned no rows");
    } catch (error) {
      attempts.push(
        `supabase: ${error instanceof Error ? error.message : String(error)}`,
      );
      console.error("[admin/ideas] list failed on supabase:", error);
    }
  } else {
    attempts.push("supabase: not configured");
  }

  try {
    const ideas = await readFromBackend();
    return NextResponse.json(
      { ok: true, ideas, source: "backend" },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    attempts.push(
      `backend: ${error instanceof Error ? error.message : String(error)}`,
    );
    console.error("[admin/ideas] list failed on the backend:", error);
  }

  // The backend may be down while Supabase answered with zero rows. Return a
  // clean empty state rather than turning the whole tab into a hard failure.
  if (supabaseIdeas) {
    return NextResponse.json(
      {
        ok: true,
        ideas: supabaseIdeas,
        source: "supabase",
        detail: attempts.join(" | "),
      },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  }

  return NextResponse.json(
    {
      ok: false,
      error: "Could not load the saved ideas.",
      detail: attempts.join(" | "),
    },
    { status: 502, headers: { "Cache-Control": "no-store" } },
  );
}

/** DELETE /api/admin/ideas - permanently remove ideas from the inbox. */
export async function DELETE(request: Request) {
  if (!(await isAuthorised())) {
    return unauthorised();
  }

  let body: { ids?: unknown };
  try {
    body = (await request.json()) as { ids?: unknown };
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid request." }, { status: 400 });
  }

  const ids = Array.isArray(body.ids)
    ? [
        ...new Set(
          body.ids.filter(
            (id): id is string => typeof id === "string" && id.trim().length > 0,
          ),
        ),
      ]
    : [];
  if (!ids.length) {
    return NextResponse.json({ ok: false, error: "No idea ids were given." }, { status: 400 });
  }
  if (ids.length > 15) {
    return NextResponse.json(
      { ok: false, error: "Remove at most 15 ideas at a time." },
      { status: 400 },
    );
  }

  if (isSupabaseConfigured()) {
    try {
      const supabase = await createAdminClient();
      const { error } = await supabase.from("tool_ideas").delete().in("id", ids);
      if (error) throw new Error(error.message);
      return NextResponse.json(
        { ok: true, ids },
        { status: 200, headers: { "Cache-Control": "no-store" } },
      );
    } catch (error) {
      console.error("[admin/ideas] delete failed on supabase:", error);
    }
  }

  try {
    const base = getBackendUrl();
    const response = await fetch(`${base}/api/admin/ideas`, {
      method: "DELETE",
      cache: "no-store",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ ids }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) {
      throw new Error(`The research backend returned ${response.status}.`);
    }
    return NextResponse.json(
      { ok: true, ids },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("[admin/ideas] delete failed on the backend:", error);
    return NextResponse.json(
      {
        ok: false,
        error: "Could not remove those ideas.",
        detail: error instanceof Error ? error.message : String(error),
      },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}

/** Update one idea through the research backend. */
async function updateViaBackend(
  id: string,
  status: string,
): Promise<ToolIdea> {
  const base = getBackendUrl();
  const response = await fetch(`${base}/api/admin/ideas/${encodeURIComponent(id)}`, {
    method: "PATCH",
    cache: "no-store",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ status }),
    signal: AbortSignal.timeout(15_000),
  });

  if (!response.ok) {
    throw new Error(`The research backend returned ${response.status}.`);
  }

  return normalizeIdea((await response.json()) as Record<string, unknown>);
}

/** PATCH /api/admin/ideas - update the review status of one idea. */
export async function PATCH(request: Request) {
  if (!(await isAuthorised())) {
    return unauthorised();
  }

  let body: { id?: unknown; status?: unknown };
  try {
    body = (await request.json()) as { id?: unknown; status?: unknown };
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid request." }, { status: 400 });
  }

  const id = typeof body.id === "string" ? body.id.trim() : "";
  const status = typeof body.status === "string" ? body.status.trim() : "";

  if (!id) {
    return NextResponse.json({ ok: false, error: "An idea id is required." }, { status: 400 });
  }
  if (!IDEA_STATUSES.has(status)) {
    return NextResponse.json({ ok: false, error: "Unknown idea status." }, { status: 400 });
  }

  if (isSupabaseConfigured()) {
    try {
      const supabase = await createAdminClient();
      const { data, error } = await supabase
        .from("tool_ideas")
        .update({ status })
        .eq("id", id)
        .select(IDEA_COLUMNS)
        .maybeSingle();

      if (error) {
        throw new Error(error.message);
      }
      if (!data) {
        return NextResponse.json({ ok: false, error: "Idea not found." }, { status: 404 });
      }

      return NextResponse.json(
        { ok: true, idea: normalizeIdea(data as Record<string, unknown>) },
        { status: 200, headers: { "Cache-Control": "no-store" } },
      );
    } catch (error) {
      console.error("[admin/ideas] update failed on supabase:", error);
    }
  }

  try {
    const idea = await updateViaBackend(id, status);
    return NextResponse.json(
      { ok: true, idea },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("[admin/ideas] update failed on the backend:", error);
    return NextResponse.json(
      {
        ok: false,
        error: "Could not update that idea.",
        detail: error instanceof Error ? error.message : String(error),
      },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}
