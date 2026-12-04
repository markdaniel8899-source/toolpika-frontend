import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  SUPABASE_UNAVAILABLE,
  isSupabaseConfigured,
} from "@/lib/supabase/config";

export const dynamic = "force-dynamic";

/**
 * The scouted tool ideas live in the Supabase `tool_ideas` table. The admin
 * dashboard reads and writes them directly here, so the Saved ideas tab keeps
 * working even when the research backend is slow or restarting.
 */

const IDEA_COLUMNS =
  "id, tool_name, category, why_trending, short_description, estimated_difficulty, search_volume, competition, report_details, status, created_at";

const IDEA_STATUSES = new Set(["new", "reviewed", "rejected", "building"]);

function normalizeIdea(row: Record<string, unknown>) {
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
    },
    status: String(row.status ?? "new"),
    created_at: typeof row.created_at === "string" ? row.created_at : null,
  };
}

/** GET /api/admin/ideas - every idea, newest first. */
export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { ok: false, error: SUPABASE_UNAVAILABLE },
      { status: 503 },
    );
  }

  const supabase = await createAdminClient();
  const { data, error } = await supabase
    .from("tool_ideas")
    .select(IDEA_COLUMNS)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("[admin/ideas] list failed:", error.message);
    return NextResponse.json(
      { ok: false, error: "Could not load the saved ideas." },
      { status: 500 },
    );
  }

  const ideas = (data ?? []).map((row) => normalizeIdea(row as Record<string, unknown>));
  return NextResponse.json({ ok: true, ideas }, { status: 200 });
}

/** PATCH /api/admin/ideas - update the review status of one idea. */
export async function PATCH(request: Request) {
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
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { ok: false, error: SUPABASE_UNAVAILABLE },
      { status: 503 },
    );
  }

  const supabase = await createAdminClient();
  const { data, error } = await supabase
    .from("tool_ideas")
    .update({ status })
    .eq("id", id)
    .select(IDEA_COLUMNS)
    .maybeSingle();

  if (error) {
    console.error("[admin/ideas] update failed:", error.message);
    return NextResponse.json(
      { ok: false, error: "Could not update that idea." },
      { status: 500 },
    );
  }
  if (!data) {
    return NextResponse.json({ ok: false, error: "Idea not found." }, { status: 404 });
  }

  return NextResponse.json(
    { ok: true, idea: normalizeIdea(data as Record<string, unknown>) },
    { status: 200 },
  );
}
