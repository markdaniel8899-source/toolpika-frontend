"use server";

import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { scoreSeo } from "@/lib/admin/seo";
import { getBackendUrl } from "@/lib/backend-client";
import { routing } from "@/i18n/routing";
import { getTool } from "@/lib/tools/registry";
import { TOOLS_CACHE_TAG } from "@/lib/tools/visibility";
import type { FormState } from "@/lib/admin/types";

async function requireUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/admin/login");
  return supabase;
}

/**
 * A client that can write.
 *
 * The service-role client is preferred because it is not affected by RLS, but
 * a deployment without the secret key still has to work: the admin's own
 * session is used instead.
 */
async function writeClient() {
  await requireUser();
  try {
    return await createAdminClient();
  } catch {
    return await createClient();
  }
}

/* -------------------------------------------------------------------------- */
/* Auth - Supabase Auth only                                                  */
/* -------------------------------------------------------------------------- */

export type AdminLoginState = {
  status: "idle" | "error";
  message?: string;
};

/** Signs in with Supabase Auth. Always redirects to /admin on success. */
export async function adminLogin(
  _prev: AdminLoginState,
  formData: FormData,
): Promise<AdminLoginState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!email || !password) {
    return { status: "error", message: "missing_fields" };
  }

  let supabase: Awaited<ReturnType<typeof createClient>>;
  try {
    supabase = await createClient();
  } catch {
    return { status: "error", message: "missing_config" };
  }

  const { error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    return { status: "error", message: "invalid_credentials" };
  }

  redirect("/admin");
}

/* -------------------------------------------------------------------------- */
/* Tools                                                                      */
/* -------------------------------------------------------------------------- */

const TOOL_STATUSES = ["draft", "live", "hidden"] as const;
type ToolStatus = (typeof TOOL_STATUSES)[number];

function readToolForm(formData: FormData) {
  const title = String(formData.get("title") ?? "").trim();
  const slug = String(formData.get("slug") ?? "").trim();
  const category = String(formData.get("category") ?? "").trim();
  const icon = String(formData.get("icon") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const status = String(formData.get("status") ?? "draft");
  const seoTitle = String(formData.get("seoTitle") ?? "").trim();
  const seoDescription = String(formData.get("seoDescription") ?? "").trim();
  const id = String(formData.get("id") ?? "").trim();

  return {
    id: id || null,
    title,
    slug,
    category,
    icon,
    description,
    status: (TOOL_STATUSES as readonly string[]).includes(status)
      ? (status as ToolStatus)
      : "draft",
    seoTitle: seoTitle || null,
    seoDescription: seoDescription || null,
  };
}

export async function saveTool(
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  await requireUser();

  const values = readToolForm(formData);

  if (!values.title || !values.slug || !values.category || !values.description) {
    return { status: "error", message: "missing_fields" };
  }

  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(values.slug)) {
    return { status: "error", message: "invalid_slug" };
  }

  const supabase = await createClient();

  const payload = {
    title: values.title,
    slug: values.slug,
    category: values.category,
    icon: values.icon || null,
    description: values.description,
    status: values.status,
    seo_title: values.seoTitle,
    seo_description: values.seoDescription,
  };

  // Registry-backed rows use a placeholder id until they are saved once;
  // upserting by slug keeps them editable without a database id.
  const isRegistryPlaceholder = values.id?.startsWith("registry-") ?? false;
  const query = !values.id || isRegistryPlaceholder
    ? supabase.from("tools").upsert(payload, { onConflict: "slug" })
    : supabase.from("tools").update(payload).eq("id", values.id);

  const { error } = await query;

  if (error) {
    return { status: "error", message: "save_failed" };
  }

  revalidatePath("/admin/tools");
  revalidatePath("/admin");

  return { status: "success" };
}

/** Registry-backed rows carry this prefix until they have a database id. */
const REGISTRY_ID_PREFIX = "registry-";

/**
 * Expire every public page that shows the tool catalogue.
 *
 * A removed tool has to disappear from the live site immediately, so the
 * cached catalogue data and the cached pages are both expired.
 */
function revalidatePublicToolRoutes(slugs: string[]) {
  // The cached catalogue data is expired first, so the next render reads the
  // fresh hidden set instead of the old one.
  updateTag(TOOLS_CACHE_TAG);

  for (const locale of routing.locales) {
    revalidatePath(`/${locale}`);
    revalidatePath(`/${locale}/all-tools`);
    revalidatePath(`/${locale}/categories`);
    revalidatePath(`/${locale}/category/[slug]`, "page");
    revalidatePath(`/${locale}/tools/[slug]`, "page");
    revalidatePath(`/${locale}/popular`);
    revalidatePath(`/${locale}/new`);
  }
  revalidatePath("/sitemap.xml");

  for (const slug of slugs) {
    revalidatePath(`/en/tools/${slug}`);
  }
}

/**
 * Hide tool slugs from the live catalogue.
 *
 * The registry ships most of the catalogue, so a shipped tool is never
 * deleted: its Supabase row is upserted with `status = "hidden"` and the slug
 * is added to `site_settings.hidden_tools`. Both are read by the public site.
 */
async function hideToolSlugs(
  admin: Awaited<ReturnType<typeof createAdminClient>>,
  slugs: string[],
) {
  const unique = [...new Set(slugs.map((slug) => slug.trim()).filter(Boolean))];
  if (!unique.length) return;

  const { data: existing, error: readError } = await admin
    .from("tools")
    .select("slug")
    .in("slug", unique);
  if (readError) {
    throw new Error(`Could not read the tool: ${readError.message}`);
  }

  const known = new Set((existing ?? []).map((row) => String(row.slug ?? "")));
  const missing = unique.filter((slug) => !known.has(slug));

  if (missing.length) {
    const rows = missing.map((slug) => {
      const registryTool = getTool(slug);
      return {
        slug,
        title: registryTool?.title ?? slug,
        category: registryTool?.category ?? "other",
        description: registryTool?.description ?? "",
        status: "hidden",
      };
    });
    const { error } = await admin.from("tools").insert(rows);
    if (error) throw new Error(`Could not hide the tool: ${error.message}`);
  }

  for (const slug of unique) {
    const { error } = await admin
      .from("tools")
      .update({ status: "hidden", updated_at: new Date().toISOString() })
      .eq("slug", slug);
    if (error) throw new Error(`Could not hide the tool: ${error.message}`);
  }

  // The slug list is the second source of truth the public site reads.
  const { data: setting } = await admin
    .from("site_settings")
    .select("value")
    .eq("key", "hidden_tools")
    .maybeSingle();
  const hidden = new Set(
    String(setting?.value || "")
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean),
  );
  for (const slug of unique) hidden.add(slug);

  const { error: settingError } = await admin
    .from("site_settings")
    .upsert(
      {
        key: "hidden_tools",
        value: [...hidden].join(","),
        updated_at: new Date().toISOString(),
      },
      { onConflict: "key" },
    );
  if (settingError) {
    throw new Error(`Tool hidden, but it may reappear: ${settingError.message}`);
  }
}

/** Removes one tool from the live catalogue. */
export async function deleteTool(id: string): Promise<void> {
  await deleteTools([id]);
}

/**
 * Removes tools from the live catalogue.
 *
 * Registry-backed tools ship in `registry.ts`, so removing one means hiding
 * the slug. Database-only tools are deleted outright. Either way the public
 * pages are revalidated, so the tool disappears from the live site at once.
 */
export async function deleteTools(ids: string[]): Promise<number> {
  const admin = await writeClient();

  const registrySlugs: string[] = [];
  let deleted = 0;

  for (const raw of ids) {
    const id = raw.trim();
    if (!id) continue;

    if (id.startsWith(REGISTRY_ID_PREFIX)) {
      registrySlugs.push(id.slice(REGISTRY_ID_PREFIX.length));
      continue;
    }

    const { data: row } = await admin
      .from("tools")
      .select("slug")
      .eq("id", id)
      .maybeSingle();
    const slug = String(row?.slug || "");

    if (slug && getTool(slug)) {
      // A shipped tool is hidden, not deleted: its overrides stay in the row.
      registrySlugs.push(slug);
      continue;
    }

    const { error } = await admin.from("tools").delete().eq("id", id);
    if (error) throw new Error(`Could not delete tool: ${error.message}`);
    deleted += 1;
  }

  if (registrySlugs.length) {
    await hideToolSlugs(admin, registrySlugs);
  }

  revalidatePublicToolRoutes(registrySlugs);
  revalidatePath("/admin/tools");
  revalidatePath("/admin");

  return deleted + registrySlugs.length;
}

/* -------------------------------------------------------------------------- */
/* Requests                                                                   */
/* -------------------------------------------------------------------------- */

const REQUEST_STATUSES = [
  "new",
  "in_progress",
  "resolved",
  "rejected",
] as const;
type RequestStatus = (typeof REQUEST_STATUSES)[number];

export async function updateRequestStatus(
  id: string,
  status: RequestStatus
): Promise<void> {
  await requireUser();

  if (!REQUEST_STATUSES.includes(status)) return;

  const supabase = await createClient();
  const { error } = await supabase
    .from("inbox_messages")
    .update({ status })
    .eq("id", id);
  if (error) throw new Error(`Could not update request: ${error.message}`);

  revalidatePath("/admin/requests");
  revalidatePath("/admin");
}

/** Permanently removes a tool request or contact message from the inbox. */
export async function deleteRequest(id: string): Promise<void> {
  await deleteRequests([id]);
}

/** Permanently removes several inbox messages in one go. */
export async function deleteRequests(ids: string[]): Promise<number> {
  const admin = await writeClient();
  const clean = [...new Set(ids.map((id) => id.trim()).filter(Boolean))];
  if (!clean.length) return 0;

  const { error } = await admin.from("inbox_messages").delete().in("id", clean);
  if (error) throw new Error(`Could not delete message: ${error.message}`);

  revalidatePath("/admin/requests");
  revalidatePath("/admin");
  return clean.length;
}

/* -------------------------------------------------------------------------- */
/* Blog                                                                       */
/* -------------------------------------------------------------------------- */

const POST_STATUSES = ["draft", "published"] as const;
type PostStatus = (typeof POST_STATUSES)[number];

export async function savePost(
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  await requireUser();

  const id = String(formData.get("id") ?? "").trim() || null;
  const title = String(formData.get("title") ?? "").trim();
  const slug = String(formData.get("slug") ?? "").trim();
  const content = String(formData.get("content") ?? "").trim();
  const seoTitle = String(formData.get("seoTitle") ?? "").trim();
  const seoDescription = String(formData.get("seoDescription") ?? "").trim();
  const status = String(formData.get("status") ?? "draft");
  const toolSlug = String(formData.get("toolSlug") ?? "").trim();
  const category = String(formData.get("category") ?? "").trim();
  const quickAnswer = String(formData.get("quickAnswer") ?? "").trim();
  const coverImageUrl = String(formData.get("coverImageUrl") ?? "").trim();
  const readingTimeMins = String(formData.get("readingTimeMins") ?? "").trim();
  const faqJsonRaw = String(formData.get("faqJson") ?? "").trim();

  if (!title || !slug || !content) {
    return { status: "error", message: "missing_fields" };
  }

  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    return { status: "error", message: "invalid_slug" };
  }

  const seoScore = scoreSeo({ title, seoTitle, seoDescription, content });
  const nextStatus = (POST_STATUSES as readonly string[]).includes(status)
    ? (status as PostStatus)
    : "draft";

  const supabase = await createAdminClient();

  // Keep the first publish date when a published post is saved again; clear it
  // when the post goes back to draft.
  let publishedAt: string | null = nextStatus === "published"
    ? new Date().toISOString()
    : null;

  if (id) {
    const { data: existing } = await supabase
      .from("posts")
      .select("status, published_at")
      .eq("id", id)
      .maybeSingle();

    if (
      nextStatus === "published" &&
      existing?.status === "published" &&
      existing.published_at
    ) {
      publishedAt = existing.published_at;
    }
  }

  let faqJson: unknown = null;
  if (faqJsonRaw) {
    try {
      faqJson = JSON.parse(faqJsonRaw);
    } catch {
      return { status: "error", message: "invalid_faq" };
    }
  }

  const payload = {
    title,
    slug,
    content,
    status: nextStatus,
    seo_title: seoTitle || null,
    seo_description: seoDescription || null,
    seo_score: seoScore,
    published_at: publishedAt,
    tool_slug: toolSlug || null,
    category: category || null,
    quick_answer: quickAnswer || null,
    cover_image_url: coverImageUrl || null,
    reading_time_mins: readingTimeMins && Number.isFinite(Number(readingTimeMins))
      ? Math.max(1, Math.trunc(Number(readingTimeMins)))
      : null,
    faq_json: faqJson,
  };

  const query = id
    ? supabase.from("posts").update(payload).eq("id", id)
    : supabase.from("posts").insert(payload);

  const { error } = await query;

  if (error) {
    return { status: "error", message: "save_failed" };
  }

  revalidatePath("/admin/blog");
  revalidatePath("/admin");
  revalidatePath("/en/blog");
  revalidatePath(`/en/blog/${slug}`);

  return { status: "success" };
}

/**
 * Ask the backend to remove the stored cover image for a post.
 *
 * The object store credentials live in the research backend, so the cleanup
 * goes through its admin endpoint. A failure here must never keep the post
 * itself from being deleted, so the error is logged and swallowed.
 */
async function deletePostCover(slug: string): Promise<void> {
  try {
    const base = getBackendUrl();
    await fetch(`${base}/api/admin/posts/cover`, {
      method: "DELETE",
      cache: "no-store",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ slug }),
      signal: AbortSignal.timeout(15_000),
    });
  } catch (error) {
    console.warn("[admin] could not remove the post cover:", error);
  }
}

/** Removes one blog post and its stored cover image. */
export async function deletePost(id: string): Promise<void> {
  await deletePosts([id]);
}

/** Removes several blog posts and their stored cover images. */
export async function deletePosts(ids: string[]): Promise<number> {
  const admin = await writeClient();
  const clean = [...new Set(ids.map((id) => id.trim()).filter(Boolean))];
  if (!clean.length) return 0;

  const { data: rows, error: readError } = await admin
    .from("posts")
    .select("id,slug")
    .in("id", clean);
  if (readError) throw new Error(`Could not read the post: ${readError.message}`);

  const { error } = await admin.from("posts").delete().in("id", clean);
  if (error) throw new Error(`Could not delete post: ${error.message}`);

  // The cover image lives in object storage, so it is removed separately.
  for (const row of rows ?? []) {
    const slug = String(row.slug || "");
    if (slug) await deletePostCover(slug);
  }

  revalidatePath("/admin/blog");
  revalidatePath("/admin");
  for (const locale of routing.locales) {
    revalidatePath(`/${locale}/blog`);
    revalidatePath(`/${locale}/blog/[slug]`, "page");
  }
  return clean.length;
}

export async function togglePostStatus(id: string, status: "draft" | "published"): Promise<void> {
  await requireUser();
  const supabase = await createAdminClient();
  let publishedAt: string | null = null;
  if (status === "published") {
    // Keep the first publish date instead of resetting it on every toggle.
    const { data: existing } = await supabase
      .from("posts")
      .select("published_at")
      .eq("id", id)
      .maybeSingle();
    publishedAt = existing?.published_at || new Date().toISOString();
  }
  const { error } = await supabase
    .from("posts")
    .update({ status, published_at: publishedAt })
    .eq("id", id);
  if (error) throw new Error(`Could not update post: ${error.message}`);

  revalidatePath("/admin/blog");
  revalidatePath("/admin");
  revalidatePath("/en/blog");
}

export async function revalidatePost(id: string): Promise<void> {
  await requireUser();
  const supabase = await createAdminClient();
  const { data } = await supabase.from("posts").select("slug").eq("id", id).maybeSingle();
  revalidatePath("/admin/blog");
  revalidatePath("/admin");
  revalidatePath("/en/blog");
  if (data?.slug) revalidatePath(`/en/blog/${data.slug}`);
}

/* -------------------------------------------------------------------------- */
/* Site settings                                                              */
/* -------------------------------------------------------------------------- */

const SETTING_KEYS = [
  "siteName",
  "siteUrl",
  "socialGithub",
  "socialX",
  "socialLinkedIn",
  "themeDefault",
] as const;

/** Persists every settings field to the site_settings table (key/value). */
export async function saveSettings(
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  void _prev;
  const supabase = await requireUser();

  const rows = SETTING_KEYS.map((key) => ({
    key,
    value: String(formData.get(key) ?? "").trim(),
    updated_at: new Date().toISOString(),
  }));

  const { error } = await supabase.from("site_settings").upsert(rows, {
    onConflict: "key",
  });

  if (error) {
    return { status: "error", message: "save_failed" };
  }

  revalidatePath("/admin/settings");
  return { status: "success" };
}
