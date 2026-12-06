import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { assertSupabaseConfigured, isSupabaseConfigured } from "@/lib/supabase/config";
import { categories, getLiveTools } from "@/lib/tools/registry";
import { getHiddenToolSlugs as getVisibleHiddenToolSlugs } from "@/lib/tools/visibility";
import type {
  AdminPost,
  AdminPostView,
  AdminRequest,
  AdminTool,
  ActivityItem,
  OverviewStats,
} from "@/lib/admin/row-types";

/**
 * Minimal admin reads. Core tables are: profiles, tools, inbox_messages.
 * Optional tables (posts, post_views, site_settings) degrade to empty results
 * when they have not been created yet, so a fresh deployment never crashes.
 */

async function rows<T>(
  promise: PromiseLike<{ data: unknown; error: { message: string } | null }>,
): Promise<T[]> {
  assertSupabaseConfigured();
  const { data, error } = await promise;
  if (error) throw new Error(`[admin] query failed: ${error.message}`);
  return (data ?? []) as T[];
}

/** Like rows(), but returns [] instead of throwing when an optional table is missing. */
async function safeRows<T>(
  promise: PromiseLike<{ data: unknown; error: { message: string } | null }>,
): Promise<T[]> {
  if (!isSupabaseConfigured()) return [];
  try {
    const { data, error } = await promise;
    if (error) {
      console.warn("[admin] optional query skipped:", error.message);
      return [];
    }
    return (data ?? []) as T[];
  } catch (error) {
    console.warn("[admin] optional query failed:", error);
    return [];
  }
}

type AdminClient = Awaited<ReturnType<typeof createAdminClient>>;

/**
 * A missing service-role key must never turn /admin into a server render
 * error (React error #441). Dashboard loaders degrade to empty data instead;
 * the core anon-backed queries still report real errors through rows().
 */
async function safeAdminClient(): Promise<AdminClient | null> {
  try {
    return await createAdminClient();
  } catch (error) {
    console.warn("[admin] service-role client unavailable:", error);
    return null;
  }
}

export interface AdminCategory {
  id: string;
  slug: string;
  label: string;
  icon: string | null;
  sort_order: number;
}

export async function getCategories(): Promise<AdminCategory[]> {
  return categories.map((category, index) => ({
    id: category.slug,
    slug: category.slug,
    label: category.label,
    icon: null,
    sort_order: index,
  }));
}

/**
 * Slugs the admin removed, so the static registry cannot resurrect them.
 *
 * The shared visibility helper is the single source of truth: it reads both
 * `site_settings.hidden_tools` and the `tools.status = "hidden"` rows, with
 * the service-role key, so the admin list and the public site always agree.
 */
async function getHiddenToolSlugs(): Promise<Set<string>> {
  if (!isSupabaseConfigured()) return new Set();
  return new Set(await getVisibleHiddenToolSlugs());
}

export async function getTools(): Promise<AdminTool[]> {
  const supabase = await createClient();
  const hidden = await getHiddenToolSlugs();
  const dbTools = await rows<AdminTool>(
    supabase.from("tools").select("*").order("title", { ascending: true }),
  );
  const bySlug = new Map(dbTools.map((tool) => [tool.slug, tool]));
  const registrySlugs = new Set<string>();

  // The registry is the source of truth for live tools. Rows that have not
  // been created in Supabase yet still appear in the admin list with a
  // placeholder id; editing one upserts it by slug.
  const fromRegistry: AdminTool[] = getLiveTools()
    .filter((tool) => !hidden.has(tool.slug))
    .map((tool) => {
    registrySlugs.add(tool.slug);
    const existing = bySlug.get(tool.slug);
    return {
      id: existing?.id ?? `registry-${tool.slug}`,
      slug: tool.slug,
      title: tool.title,
      category: tool.category,
      icon: tool.icon,
      description: tool.description,
      status: "live",
      usage_count: existing?.usage_count ?? 0,
      seo_title: existing?.seo_title ?? null,
      seo_description: existing?.seo_description ?? null,
      created_at: existing?.created_at ?? new Date().toISOString(),
      updated_at: existing?.updated_at ?? new Date().toISOString(),
    };
  });

  // A removed tool must not come back through its database row either, so the
  // hidden slug list and the hidden status both filter the database rows.
  const extras = dbTools.filter(
    (tool) =>
      !registrySlugs.has(tool.slug) &&
      !hidden.has(tool.slug) &&
      String(tool.status ?? "live").toLowerCase() !== "hidden",
  );

  return [...fromRegistry, ...extras].sort((a, b) => a.title.localeCompare(b.title));
}

export async function getRequests(): Promise<AdminRequest[]> {
  const supabase = await createClient();
  return rows<AdminRequest>(
    supabase
      .from("inbox_messages")
      .select("*")
      .order("created_at", { ascending: false }),
  );
}

export async function getPosts(): Promise<AdminPost[]> {
  // Service-role client bypasses RLS that hides backend-published posts.
  // A missing service-role key degrades to an empty list, never a page crash.
  const supabase = await safeAdminClient();
  if (!supabase) return [];
  return rows<AdminPost>(
    supabase.from("posts").select("*").order("created_at", { ascending: false }),
  );
}

export async function getPostViews(): Promise<AdminPostView[]> {
  const supabase = await safeAdminClient();
  if (!supabase) return [];
  return safeRows<AdminPostView>(supabase.from("post_views").select("*"));
}

export async function getOverviewStats(): Promise<OverviewStats> {
  const supabase = await createClient();
  const admin = await safeAdminClient();
  const hidden = await getHiddenToolSlugs();
  const emptyIds: { id: string }[] = [];
  const emptyViews: { views: number }[] = [];
  const [requests, posts, views] = await Promise.all([
    rows<AdminRequest>(supabase.from("inbox_messages").select("id, status")),
    admin
      ? rows<{ id: string }>(admin.from("posts").select("id"))
      : Promise.resolve(emptyIds),
    admin
      ? safeRows<{ views: number }>(admin.from("post_views").select("views"))
      : Promise.resolve(emptyViews),
  ]);

  return {
    // The registry is the source of truth for live tools. Supabase only holds
    // admin overrides and usage counters, so counting database rows would
    // report a handful of tools instead of the real catalogue. Removed tools
    // are not counted either, so the dashboard matches the live site.
    totalTools: getLiveTools().filter((tool) => !hidden.has(tool.slug)).length,
    pendingRequests: requests.filter(
      (request) => request.status === "new" || request.status === "in_progress",
    ).length,
    totalPosts: posts.length,
    viewsToday: views.reduce((sum, view) => sum + (view.views || 0), 0),
  };
}

export async function getRecentActivity(limit = 8): Promise<ActivityItem[]> {
  const [requests, tools] = await Promise.all([getRequests(), getTools()]);

  const items: ActivityItem[] = [
    ...requests.slice(0, limit).map((request) => ({
      id: `request-${request.id}`,
      kind: "request" as const,
      label: request.tool_name ?? request.name ?? "Message",
      detail: request.email ?? "",
      at: request.created_at,
    })),
    ...tools.slice(0, limit).map((tool) => ({
      id: `tool-${tool.id}`,
      kind: "tool" as const,
      label: tool.title,
      detail: tool.status,
      at: tool.updated_at ?? tool.created_at,
    })),
  ];

  return items
    .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())
    .slice(0, limit);
}

export async function getTopTools(limit = 5): Promise<AdminTool[]> {
  const supabase = await createClient();
  return rows<AdminTool>(
    supabase
      .from("tools")
      .select("*")
      .order("usage_count", { ascending: false })
      .limit(limit),
  );
}

export interface AdminSetting {
  key: string;
  value: string;
  updated_at: string;
}

export async function getSettings(): Promise<Record<string, string>> {
  if (!isSupabaseConfigured()) return {};
  const supabase = await createClient();
  const settings = await safeRows<AdminSetting>(
    supabase.from("site_settings").select("key, value"),
  );

  return settings.reduce<Record<string, string>>((acc, setting) => {
    acc[setting.key] = setting.value;
    return acc;
  }, {});
}
