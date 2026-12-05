"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { scoreSeo } from "@/lib/admin/seo";
import type { FormState } from "@/lib/admin/types";

async function requireUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/admin/login");
  return supabase;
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

export async function deleteTool(id: string): Promise<void> {
  const supabase = await requireUser();

  let slug = "";
  if (id.startsWith("registry-")) {
    // Placeholder rows have no database record - hide the registry slug instead.
    slug = id.slice("registry-".length);
  } else {
    const { data: row } = await supabase
      .from("tools")
      .select("slug")
      .eq("id", id)
      .maybeSingle();
    slug = String(row?.slug || "");
    const { error } = await supabase.from("tools").delete().eq("id", id);
    if (error) throw new Error(`Could not delete tool: ${error.message}`);
  }

  if (slug) {
    const { data: setting } = await supabase
      .from("site_settings")
      .select("value")
      .eq("key", "hidden_tools")
      .maybeSingle();
    const hidden = String(setting?.value || "")
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
    if (!hidden.includes(slug)) hidden.push(slug);
    const { error: settingError } = await supabase
      .from("site_settings")
      .upsert({ key: "hidden_tools", value: hidden.join(",") }, { onConflict: "key" });
    if (settingError) {
      throw new Error(`Tool deleted, but it may reappear: ${settingError.message}`);
    }
  }

  revalidatePath("/admin/tools");
  revalidatePath("/admin");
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
  const supabase = await requireUser();

  const { error } = await supabase.from("inbox_messages").delete().eq("id", id);
  if (error) throw new Error(`Could not delete message: ${error.message}`);

  revalidatePath("/admin/requests");
  revalidatePath("/admin");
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

export async function deletePost(id: string): Promise<void> {
  await requireUser();
  const supabase = await createAdminClient();
  const { data: existing } = await supabase
    .from("posts")
    .select("slug")
    .eq("id", id)
    .maybeSingle();
  const { error } = await supabase.from("posts").delete().eq("id", id);
  if (error) throw new Error(`Could not delete post: ${error.message}`);

  revalidatePath("/admin/blog");
  revalidatePath("/admin");
  revalidatePath("/en/blog");
  if (existing?.slug) revalidatePath(`/en/blog/${existing.slug}`);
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
