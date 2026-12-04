"use client";

/* eslint-disable @next/next/no-img-element -- Admin thumbnails come from arbitrary external URLs (Supabase storage / user input), which next/image cannot optimize without unbounded remotePatterns. */
import { useActionState, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useFormStatus } from "react-dom";
import {
  Check,
  ExternalLink,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import {
  deletePost,
  revalidatePost,
  savePost,
  togglePostStatus,
} from "@/app/admin/actions";
import { getSeoChecks, scoreSeo } from "@/lib/admin/seo";
import { getTool } from "@/lib/tools/registry";
import type { AdminPost } from "@/lib/admin/row-types";

export interface PostEditorCopy {
  add: string;
  title: string;
  slug: string;
  contentLabel: string;
  contentPlaceholder: string;
  seoTitle: string;
  seoDescription: string;
  publish: string;
  unpublish: string;
  save: string;
  saving: string;
  cancel: string;
  delete: string;
  deleteConfirm: string;
  errorMissing: string;
  errorSlug: string;
  errorFaq: string;
  errorSave: string;
  saved: string;
  toolSlug: string;
  category: string;
  coverImage: string;
  quickAnswer: string;
  readingTime: string;
  status: string;
  actions: string;
  seoScore: string;
  views: string;
}

export interface BlogManagerStats {
  total: number;
  published: number;
  drafts: number;
  covered: number;
  totalTools: number;
  averageScore: number;
  totalViews: number;
}

const CATEGORY_OPTIONS = ["converter", "calculator", "code", "security", "text", "image", "file"];
const inputClass =
  "h-10 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground outline-none placeholder:text-muted-400 focus:border-accent focus:ring-2 focus:ring-accent/10";

function SubmitButton({ saveLabel, savingLabel }: { saveLabel: string; savingLabel: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className="tp-admin-btn">
      {pending ? savingLabel : saveLabel}
    </button>
  );
}

function scoreColor(score: number | null) {
  const value = score ?? 0;
  if (value >= 85) return "bg-emerald-50 text-emerald-700 border-emerald-200";
  if (value >= 70) return "bg-amber-50 text-amber-700 border-amber-200";
  return "bg-rose-50 text-rose-700 border-rose-200";
}

function formatDate(value: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export function BlogManager({
  posts,
  stats,
  copy,
}: {
  posts: AdminPost[];
  stats: BlogManagerStats;
  copy: PostEditorCopy;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [state, formAction] = useActionState(savePost, { status: "idle" as const });

  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "published" | "draft">("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [editing, setEditing] = useState<AdminPost | null>(null);
  const [formOpen, setFormOpen] = useState(false);

  const [form, setForm] = useState({
    id: "",
    title: "",
    slug: "",
    toolSlug: "",
    category: "",
    status: "draft" as "draft" | "published",
    coverImageUrl: "",
    quickAnswer: "",
    readingTimeMins: "",
    seoTitle: "",
    seoDescription: "",
    content: "",
    faqJson: "[]",
  });

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return posts.filter((post) => {
      if (statusFilter !== "all" && post.status !== statusFilter) return false;
      if (categoryFilter !== "all" && post.category !== categoryFilter) return false;
      if (!needle) return true;
      return (
        post.title.toLowerCase().includes(needle) ||
        (post.tool_slug ?? "").toLowerCase().includes(needle) ||
        post.slug.toLowerCase().includes(needle)
      );
    });
  }, [posts, query, statusFilter, categoryFilter]);

  const checks = useMemo(
    () =>
      getSeoChecks({
        title: form.title,
        seoTitle: form.seoTitle,
        seoDescription: form.seoDescription,
        content: form.content,
      }),
    [form.title, form.seoTitle, form.seoDescription, form.content],
  );
  const liveScore = useMemo(
    () =>
      scoreSeo({
        title: form.title,
        seoTitle: form.seoTitle,
        seoDescription: form.seoDescription,
        content: form.content,
      }),
    [form.title, form.seoTitle, form.seoDescription, form.content],
  );

  const coverage = stats.totalTools ? Math.round((stats.covered / stats.totalTools) * 100) : 0;
  const quickWords = form.quickAnswer.trim() ? form.quickAnswer.trim().split(/\s+/).length : 0;

  const update = (key: keyof typeof form, value: string) =>
    setForm((previous) => ({ ...previous, [key]: value }));

  const openCreate = () => {
    setEditing(null);
    setForm({
      id: "",
      title: "",
      slug: "",
      toolSlug: "",
      category: "",
      status: "draft",
      coverImageUrl: "",
      quickAnswer: "",
      readingTimeMins: "",
      seoTitle: "",
      seoDescription: "",
      content: "",
      faqJson: "[]",
    });
    setFormOpen(true);
  };

  const openEdit = (post: AdminPost) => {
    setEditing(post);
    setForm({
      id: post.id,
      title: post.title,
      slug: post.slug,
      toolSlug: post.tool_slug ?? "",
      category: post.category ?? "",
      status: post.status,
      coverImageUrl: post.cover_image_url ?? "",
      quickAnswer: post.quick_answer ?? "",
      readingTimeMins: post.reading_time_mins ? String(post.reading_time_mins) : "",
      seoTitle: post.seo_title ?? "",
      seoDescription: post.seo_description ?? "",
      content: post.content,
      faqJson: JSON.stringify(post.faq_json ?? [], null, 2),
    });
    setFormOpen(true);
  };

  const closeEditor = () => {
    setFormOpen(false);
    setEditing(null);
    router.refresh();
  };

  const run = (action: () => Promise<void>) =>
    startTransition(() => {
      void action().then(() => router.refresh());
    });

  const errorMessage =
    state.status === "error"
      ? state.message === "invalid_slug"
        ? copy.errorSlug
        : state.message === "missing_fields"
          ? copy.errorMissing
          : state.message === "invalid_faq"
            ? copy.errorFaq
            : copy.errorSave
      : null;

  const BlogRow = ({ post }: { post: AdminPost }) => {
    const tool = post.tool_slug ? getTool(post.tool_slug) : null;
    const category = post.category ?? tool?.category ?? "—";

    return (
      <tr key={post.id} className="border-b border-border last:border-0 hover:bg-muted/40">
        <td className="px-4 py-3">
          <div className="flex items-center gap-3">
            {post.cover_image_url ? (
              <img
                src={post.cover_image_url}
                alt=""
                className="h-7 w-12 shrink-0 rounded border border-border object-cover"
              />
            ) : (
              <span className="h-7 w-12 shrink-0 rounded border border-border bg-muted" />
            )}
            <div className="min-w-0">
              <p className="truncate font-medium text-foreground">{post.title}</p>
              <a
                href={`/en/blog/${post.slug}`}
                target="_blank"
                rel="noopener noreferrer"
                title="Preview live"
                className="text-[11px] text-muted-foreground hover:text-accent"
              >
                /en/blog/{post.slug} ↗
              </a>
            </div>
          </div>
        </td>
        <td className="px-4 py-3">
          {post.tool_slug ? (
            <a
              href={`/en/tools/${post.tool_slug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-md bg-accent-50 px-2 py-1 text-xs font-medium text-accent-700 hover:bg-accent-100"
            >
              {post.tool_slug}
            </a>
          ) : (
            <span className="text-xs text-muted-foreground">—</span>
          )}
        </td>
        <td className="px-4 py-3">
          <span className="rounded-full bg-muted px-2.5 py-1 text-[11px] font-medium capitalize text-muted-foreground">
            {category}
          </span>
        </td>
        <td className="px-4 py-3">
          <span className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${scoreColor(post.seo_score)}`}>
            {post.seo_score ?? 0}
          </span>
        </td>
        <td className="px-4 py-3">
          <button
            type="button"
            disabled={isPending}
            onClick={() =>
              run(() =>
                togglePostStatus(
                  post.id,
                  post.status === "published" ? "draft" : "published"
                )
              )
            }
            className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
              post.status === "published"
                ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                : "bg-muted text-slate-600 hover:bg-muted/80"
            }`}
          >
            {post.status === "published" ? "Published" : "Draft"}
          </button>
        </td>
        <td className="px-4 py-3 text-xs text-muted-foreground">
          <p className="font-medium text-foreground">
            {(post.views || 0).toLocaleString()} views
          </p>
          <p>{formatDate(post.published_at ?? post.created_at)}</p>
        </td>
        <td className="px-4 py-3">
          <div className="flex items-center justify-end gap-1">
            <a
              href={`/en/blog/${post.slug}`}
              target="_blank"
              rel="noopener noreferrer"
              title="Preview live"
              className="grid h-8 w-8 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-accent"
            >
              <ExternalLink className="h-4 w-4" />
            </a>
            <button
              type="button"
              onClick={() => openEdit(post)}
              title="Edit"
              className="grid h-8 w-8 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-accent"
            >
              <Pencil className="h-4 w-4" />
            </button>
            <button
              type="button"
              disabled={isPending}
              onClick={() => run(() => revalidatePost(post.id))}
              title="Revalidate"
              className="grid h-8 w-8 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-accent"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
            <button
              type="button"
              disabled={isPending}
              onClick={() => {
                if (window.confirm(copy.deleteConfirm)) {
                  run(() => deletePost(post.id));
                }
              }}
              title="Delete"
              className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        </td>
      </tr>
    );
  };

  return (
    <div className="space-y-6">
      {/* Row 1: KPI cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-border bg-background p-5 shadow-xs">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Total Articles
          </p>
          <p className="mt-3 text-3xl font-semibold tracking-tight text-foreground">
            {stats.total}
          </p>
          <p className="mt-2 text-xs text-muted-foreground">
            <span className="font-medium text-emerald-600">{stats.published}</span> published ·
            {stats.drafts} drafts
          </p>
        </div>
        <div className="rounded-xl border border-border bg-background p-5 shadow-xs">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Tool Coverage
          </p>
          <p className="mt-3 text-3xl font-semibold tracking-tight text-foreground">
            {stats.covered}
            <span className="text-base font-normal text-muted-foreground"> / {stats.totalTools}</span>
          </p>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-accent-600" style={{ width: `${coverage}%` }} />
          </div>
          <p className="mt-2 text-xs text-muted-foreground">{coverage}% of live tools covered</p>
        </div>
        <div className="rounded-xl border border-border bg-background p-5 shadow-xs">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Avg. SEO / GEO Score
          </p>
          <p className="mt-3 text-3xl font-semibold tracking-tight text-foreground">
            {stats.averageScore}
          </p>
          <p className="mt-2 text-xs text-muted-foreground">Across scored articles</p>
        </div>
        <div className="rounded-xl border border-border bg-background p-5 shadow-xs">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Total Blog Views
          </p>
          <p className="mt-3 text-3xl font-semibold tracking-tight text-foreground">
            {stats.totalViews.toLocaleString()}
          </p>
          <p className="mt-2 text-xs text-muted-foreground">All-time article views</p>
        </div>
      </section>

      {/* Row 3: Posts table */}
      <section className="rounded-xl border border-border bg-background shadow-xs">
        <div className="flex flex-col gap-3 border-b border-border p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
            <label className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search by title or tool slug..."
                className={`${inputClass} pl-9`}
              />
            </label>
            <div className="flex gap-1 rounded-lg border border-border p-1">
              {(["all", "published", "draft"] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setStatusFilter(value)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize ${
                    statusFilter === value ? "bg-accent-50 text-accent-700" : "text-muted-foreground hover:text-slate-900"
                  }`}
                >
                  {value === "all" ? "All" : value === "published" ? "Published" : "Drafts"}
                </button>
              ))}
              <select
                value={categoryFilter}
                onChange={(event) => setCategoryFilter(event.target.value)}
                className={`${inputClass} sm:w-44`}
                aria-label="Filter by category"
              >
                <option value="all">All categories</option>
                {CATEGORY_OPTIONS.map((value) => (
                  <option key={value} value={value}>{value}</option>
                ))}
              </select>
            </div>
          </div>
          <button type="button" onClick={openCreate} className="tp-admin-btn shrink-0">
            <Plus className="h-4 w-4" aria-hidden="true" />
            {copy.add}
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-full border-collapse text-left text-[13px]">
            <thead>
              <tr className="border-b border-border">
                <th className="px-4 py-3 font-semibold text-muted-foreground first:pl-0 last:pr-0">
                  Article
                </th>
                <th className="px-4 py-3 font-semibold text-muted-foreground">
                  Linked Tool
                </th>
                <th className="px-4 py-3 font-semibold text-muted-foreground">
                  Category
                </th>
                <th className="px-4 py-3 font-semibold text-muted-foreground">
                  SEO Score
                </th>
                <th className="px-4 py-3 font-semibold text-muted-foreground">
                  Status
                </th>
                <th className="px-4 py-3 font-semibold text-muted-foreground">
                  Views & Date
                </th>
                <th className="px-4 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((post) => (
                <BlogRow key={post.id} post={post} />
              ))}
            </tbody>
          </table>
          </div>
          {filtered.length === 0 ? (
            <p className="px-4 py-10 text-center text-sm text-muted-foreground">
              No posts yet.
            </p>
          ) : null}
        </section>

        {/* Row 4: Slide-over editor */}
        {formOpen ? (
          <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40" role="dialog" aria-modal="true">
            <div className="h-full w-full max-w-2xl overflow-y-auto bg-background shadow-2xl">
              <div className="sticky top-0 z-10 flex items-center justify-between border-b border-border pb-6 bg-background px-6">
                <div>
                  <h2 className="font-sans text-lg font-semibold tracking-tight text-foreground">
                    {editing ? "Edit post" : "New post"}
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Every field syncs directly with Supabase.
                  </p>
                </div>
                <button type="button" onClick={closeEditor} className="grid h-9 w-9 place-items-center rounded-lg border border-border text-slate-500 hover:text-slate-900" aria-label="Close editor">
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form action={formAction} className="space-y-5 p-6">
                <input type="hidden" name="id" value={form.id} />
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block">
                    <span className="mb-1.5 block text-xs font-medium text-slate-700">Title</span>
                    <input name="title" value={form.title} onChange={(event) => update("title", event.target.value)} className={inputClass} required />
                  </label>
                  <label className="block">
                    <span className="mb-1.5 block text-xs font-medium text-slate-700">Slug</span>
                    <input name="slug" value={form.slug} onChange={(event) => update("slug", event.target.value)} className={inputClass} required />
                  </label>
                  <label className="block">
                    <span className="mb-1.5 block text-xs font-medium text-slate-700">Linked Tool Slug</span>
                    <input name="toolSlug" value={form.toolSlug} onChange={(event) => update("toolSlug", event.target.value)} className={inputClass} placeholder="password-generator" />
                  </label>
                  <label className="block">
                    <span className="mb-1.5 block text-xs font-medium text-slate-700">Category</span>
                    <select name="category" value={form.category} onChange={(event) => update("category", event.target.value)} className={inputClass}>
                      <option value="">None</option>
                      {CATEGORY_OPTIONS.map((value) => (
                        <option key={value} value={value}>{value}</option>
                      ))}
                    </select>
                  </label>
                  <label className="block">
                    <span className="mb-1.5 block text-xs font-medium text-slate-700">Status</span>
                    <select name="status" value={form.status} onChange={(event) => update("status", event.target.value)} className={inputClass}>
                      <option value="draft">Draft</option>
                      <option value="published">Published</option>
                    </select>
                  </label>
                  <label className="block">
                    <span className="mb-1.5 block text-xs font-medium text-slate-700">Reading Time (mins)</span>
                    <input name="readingTimeMins" type="number" min={1} value={form.readingTimeMins} onChange={(event) => update("readingTimeMins", event.target.value)} className={inputClass} />
                  </label>
                </div>

                <label className="block">
                  <span className="mb-1.5 block text-xs font-medium text-slate-700">Cover Image URL</span>
                  <input name="coverImageUrl" value={form.coverImageUrl} onChange={(event) => update("coverImageUrl", event.target.value)} className={inputClass} placeholder="https://.../cover.png" />
                  {form.coverImageUrl ? (
                    <img src={form.coverImageUrl} alt="Cover preview" className="mt-3 h-28 w-full rounded-lg border border-border object-cover" />
                  ) : null}
                </label>

                <label className="block">
                  <span className="mb-1.5 flex items-center justify-between text-xs font-medium text-slate-700">
                    Quick Answer (GEO/AEO)
                    <span className={quickWords >= 45 && quickWords <= 60 ? "text-emerald-600" : "text-amber-600"}>{quickWords} words</span>
                  </span>
                  <textarea name="quickAnswer" value={form.quickAnswer} onChange={(event) => update("quickAnswer", event.target.value)} rows={4} className={`${inputClass} h-auto py-2`} />
                </label>

                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block">
                    <span className="mb-1.5 flex items-center justify-between text-xs font-medium text-slate-700">
                      SEO Title <span className={form.seoTitle.length >= 50 && form.seoTitle.length <= 60 ? "text-emerald-600" : "text-slate-400"}>{form.seoTitle.length}/60</span>
                    </span>
                    <input name="seoTitle" value={form.seoTitle} onChange={(event) => update("seoTitle", event.target.value)} className={inputClass} />
                  </label>
                  <label className="block">
                    <span className="mb-1.5 flex items-center justify-between text-xs font-medium text-slate-700">
                      SEO Description <span className={form.seoDescription.length >= 135 && form.seoDescription.length <= 155 ? "text-emerald-600" : "text-slate-400"}>{form.seoDescription.length}/155</span>
                    </span>
                    <textarea name="seoDescription" value={form.seoDescription} onChange={(event) => update("seoDescription", event.target.value)} rows={3} className={`${inputClass} h-auto py-2`} />
                  </label>
                </div>

                <div className="rounded-lg border border-border bg-muted p-3">
                  <p className="mb-2 text-xs font-semibold text-foreground">Live SEO score: {liveScore}/100</p>
                  <div className="flex flex-wrap gap-2">
                    {checks.map((check, index) => (
                      <span key={check.id} className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] ${check.ok ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-slate-200 bg-background text-slate-500"}`}>
                        {check.ok ? <Check className="h-3 w-3" /> : null}{" "}
                        {["SEO Title", "SEO Description", "Headings"][index]}
                      </span>
                    ))}
                  </div>
                </div>

                <label className="block">
                  <span className="mb-1.5 block text-xs font-medium text-slate-700">HTML Content Editor</span>
                  <textarea name="content" value={form.content} onChange={(event) => update("content", event.target.value)} rows={14} className={`${inputClass} h-auto py-3 font-mono text-xs`} required />
                </label>

                <label className="block">
                  <span className="mb-1.5 block text-xs font-medium text-slate-700">FAQ JSON</span>
                  <textarea name="faqJson" value={form.faqJson} onChange={(event) => update("faqJson", event.target.value)} rows={6} className={`${inputClass} h-auto py-3 font-mono text-xs`} />
                </label>

                {errorMessage ? (
                  <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{errorMessage}</p>
                ) : null}
                {state.status === "success" ? (
                  <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{copy.saved}</p>
                ) : null}

                <div className="flex items-center justify-end gap-3 border-t border-border pt-4">
                  <button type="button" onClick={closeEditor} className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-slate-600 hover:bg-muted">
                    {copy.cancel}
                  </button>
                  <SubmitButton saveLabel={copy.save} savingLabel={copy.saving} />
                </div>
              </form>
            </div>
          </div>
        ) : null}
      </div>
  );
}
