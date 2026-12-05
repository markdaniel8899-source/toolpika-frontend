"use client";

/* eslint-disable @next/next/no-img-element -- Cover images come from arbitrary external URLs that next/image cannot optimize without unbounded remotePatterns. */
import { useActionState, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useFormStatus } from "react-dom";
import {
  Check,
  Eye,
  FileText,
  Gauge,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Send,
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

export interface BlogManagerStats {
  total: number;
  published: number;
  drafts: number;
  covered: number;
  totalTools: number;
  averageScore: number;
  totalViews: number;
}

export interface PostEditorCopy {
  add: string;
  title: string;
  status: string;
  actions: string;
  slug: string;
  viewsLabel: string;
  noneOptional: string;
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
  quickAnswerHint: string;
  quickAnswerWords: string;
  readingTime: string;
  seoTitle: string;
  seoDescription: string;
  seoHeadings: string;
  contentPlaceholder: string;
  contentEditor: string;
  faqJson: string;
  liveScore: string;
  publish: string;
  unpublish: string;
  empty: string;
  searchPlaceholder: string;
  allStatuses: string;
  allCategories: string;
  statusPublished: string;
  statusDraft: string;
  preview: string;
  edit: string;
  revalidate: string;
  editorTitle: string;
  editorSubtitle: string;
  stats: {
    total: string;
    published: string;
    drafts: string;
    coverage: string;
    coverageHint: string;
    score: string;
    scoreHint: string;
    views: string;
    viewsHint: string;
  };
  table: {
    article: string;
    linkedTool: string;
    category: string;
    seoScore: string;
    status: string;
    viewsDate: string;
    actions: string;
  };
}

const CATEGORY_OPTIONS = [
  "converter",
  "calculator",
  "code",
  "security",
  "text",
  "image",
  "file",
];

function SubmitButton({ copy }: { copy: PostEditorCopy }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className="ap-btn ap-btn--primary">
      {pending ? copy.saving : copy.save}
    </button>
  );
}

function scoreTone(score: number | null) {
  const value = score ?? 0;
  if (value >= 85) return "success";
  if (value >= 70) return "warning";
  return "danger";
}

function formatDate(value: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      });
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
  const [state, formAction] = useActionState(savePost, {
    status: "idle" as const,
  });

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

  const coverage = stats.totalTools
    ? Math.round((stats.covered / stats.totalTools) * 100)
    : 0;
  const quickWords = form.quickAnswer.trim()
    ? form.quickAnswer.trim().split(/\s+/).length
    : 0;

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

  const checkLabels = [copy.seoTitle, copy.seoDescription, copy.seoHeadings];

  const statusTabs = [
    { value: "all" as const, label: copy.allStatuses },
    { value: "published" as const, label: copy.statusPublished },
    { value: "draft" as const, label: copy.statusDraft },
  ];

  return (
    <div className="flex flex-col gap-5">
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="ap-stat ap-glass ap-card--hover">
          <div className="ap-stat-top">
            <span className="ap-stat-label">{copy.stats.total}</span>
            <span className="ap-stat-icon"><FileText aria-hidden="true" /></span>
          </div>
          <p className="ap-stat-value">{stats.total}</p>
          <p className="ap-stat-hint">
            <span className="font-bold text-[var(--ap-success)]">{stats.published}</span>{" "}
            {copy.stats.published} · {stats.drafts} {copy.stats.drafts.toLowerCase()}
          </p>
        </div>

        <div className="ap-stat ap-glass ap-card--hover">
          <div className="ap-stat-top">
            <span className="ap-stat-label">{copy.stats.coverage}</span>
            <span className="ap-stat-icon"><Send aria-hidden="true" /></span>
          </div>
          <p className="ap-stat-value">
            {stats.covered}
            <span className="text-base font-medium text-[var(--ap-muted)]">
              {" "}/ {stats.totalTools}
            </span>
          </p>
          <div className="ap-bar-track mt-3">
            <span className="ap-bar-fill" style={{ width: `${coverage}%` }} />
          </div>
          <p className="ap-stat-hint">
            {coverage}% {copy.stats.coverageHint}
          </p>
        </div>

        <div className="ap-stat ap-glass ap-card--hover">
          <div className="ap-stat-top">
            <span className="ap-stat-label">{copy.stats.score}</span>
            <span className="ap-stat-icon"><Gauge aria-hidden="true" /></span>
          </div>
          <p className="ap-stat-value">{stats.averageScore}</p>
          <p className="ap-stat-hint">{copy.stats.scoreHint}</p>
        </div>

        <div className="ap-stat ap-glass ap-card--hover">
          <div className="ap-stat-top">
            <span className="ap-stat-label">{copy.stats.views}</span>
            <span className="ap-stat-icon"><Eye aria-hidden="true" /></span>
          </div>
          <p className="ap-stat-value">{stats.totalViews.toLocaleString()}</p>
          <p className="ap-stat-hint">{copy.stats.viewsHint}</p>
        </div>
      </section>

      <section className="ap-card ap-glass ap-card--flush">
        <div className="ap-toolbar px-4 py-4 sm:px-5">
          <div className="ap-toolbar-group">
            <label className="ap-search">
              <Search aria-hidden="true" />
              <span className="sr-only">{copy.searchPlaceholder}</span>
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={copy.searchPlaceholder}
                className="ap-input"
              />
            </label>
            <div className="ap-tabs" role="tablist" aria-label={copy.status}>
              {statusTabs.map((tab) => (
                <button
                  key={tab.value}
                  type="button"
                  role="tab"
                  aria-selected={statusFilter === tab.value}
                  onClick={() => setStatusFilter(tab.value)}
                  className="ap-tab"
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <select
              value={categoryFilter}
              onChange={(event) => setCategoryFilter(event.target.value)}
              className="ap-select"
              style={{ width: "auto", minWidth: 170 }}
              aria-label={copy.category}
            >
              <option value="all">{copy.allCategories}</option>
              {CATEGORY_OPTIONS.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </div>
          <button type="button" onClick={openCreate} className="ap-btn ap-btn--primary">
            <Plus aria-hidden="true" />
            {copy.add}
          </button>
        </div>

        {filtered.length === 0 ? (
          <div className="p-4 sm:p-6">
            <p className="ap-empty">{copy.empty}</p>
          </div>
        ) : (
          <div className="ap-table-wrap ap-table-wrap--blog">
            <table className="ap-table ap-table--blog">
              <thead>
                <tr>
                  <th>{copy.table.article}</th>
                  <th>{copy.table.linkedTool}</th>
                  <th>{copy.table.category}</th>
                  <th>{copy.table.seoScore}</th>
                  <th>{copy.table.status}</th>
                  <th>{copy.table.viewsDate}</th>
                  <th className="text-right">{copy.table.actions}</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((post) => {
                  const tool = post.tool_slug ? getTool(post.tool_slug) : null;
                  // Backfill the badge from the tool registry when the post row's
                  // category is empty (older autoblog posts).
                  const category = post.category || tool?.category || "—";
                  const published = post.status === "published";

                  return (
                    <tr key={post.id}>
                      <td className="min-w-[170px]">
                        <div className="flex items-center gap-3">
                          {post.cover_image_url ? (
                            <img
                              src={post.cover_image_url}
                              alt=""
                              className="h-9 w-14 shrink-0 rounded-lg border border-[var(--ap-line)] object-cover"
                            />
                          ) : (
                            <span className="h-9 w-14 shrink-0 rounded-lg border border-[var(--ap-line)] bg-[var(--ap-hover)]" />
                          )}
                          <span className="min-w-0">
                            <span className="ap-table-primary block truncate">{post.title}</span>
                            <a
                              href={`/en/blog/${post.slug}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="ap-table-secondary block truncate hover:text-[var(--ap-accent)]"
                              title={copy.preview}
                            >
                              /en/blog/{post.slug} ↗
                            </a>
                          </span>
                        </div>
                      </td>
                      <td>
                        {post.tool_slug ? (
                          <a
                            href={`/en/tools/${post.tool_slug}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="ap-pill"
                            data-tone="accent"
                          >
                            {post.tool_slug}
                          </a>
                        ) : (
                          <span className="text-[var(--ap-muted)]">—</span>
                        )}
                      </td>
                      <td>
                        <span className="ap-pill" data-tone="neutral">{category}</span>
                      </td>
                      <td>
                        <span className="ap-pill" data-tone={scoreTone(post.seo_score)}>
                          {post.seo_score ?? 0}
                        </span>
                      </td>
                      <td>
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() =>
                            run(() =>
                              togglePostStatus(post.id, published ? "draft" : "published")
                            )
                          }
                          className="ap-pill"
                          data-tone={published ? "success" : "neutral"}
                          title={published ? copy.unpublish : copy.publish}
                        >
                          {published ? copy.statusPublished : copy.statusDraft}
                        </button>
                      </td>
                      <td className="whitespace-nowrap">
                        <span className="ap-table-primary block">
                          {(post.views || 0).toLocaleString()} {copy.viewsLabel}
                        </span>
                        <span className="ap-table-secondary block">
                          {formatDate(post.published_at ?? post.created_at)}
                        </span>
                      </td>
                      <td>
                        <div className="ap-table-actions">
                          <a
                            href={`/en/blog/${post.slug}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="ap-icon-btn ap-icon-btn--plain"
                            aria-label={`${copy.preview}: ${post.title}`}
                            title={copy.preview}
                          >
                            <Eye aria-hidden="true" />
                          </a>
                          <button
                            type="button"
                            onClick={() => openEdit(post)}
                            className="ap-icon-btn ap-icon-btn--plain"
                            aria-label={`${copy.edit}: ${post.title}`}
                            title={copy.edit}
                          >
                            <Pencil aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => run(() => revalidatePost(post.id))}
                            className="ap-icon-btn ap-icon-btn--plain"
                            aria-label={`${copy.revalidate}: ${post.title}`}
                            title={copy.revalidate}
                          >
                            <RefreshCw aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => {
                              if (window.confirm(copy.deleteConfirm)) {
                                run(() => deletePost(post.id));
                              }
                            }}
                            className="ap-icon-btn ap-icon-btn--plain"
                            data-danger="true"
                            aria-label={`${copy.delete}: ${post.title}`}
                            title={copy.delete}
                          >
                            <Trash2 aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {formOpen ? (
        <div className="ap-overlay" role="dialog" aria-modal="true" aria-label={copy.editorTitle}>
          <div className="ap-panel">
            <div className="ap-panel-head">
              <div className="min-w-0">
                <h2 className="ap-card-title">{copy.editorTitle}</h2>
                <p className="ap-card-desc">
                  {editing ? `${copy.edit}: ${editing.title}` : copy.add}
                </p>
                <p className="ap-hint mt-1">{copy.editorSubtitle}</p>
              </div>
              <button
                type="button"
                onClick={closeEditor}
                className="ap-icon-btn"
                aria-label={copy.cancel}
              >
                <X aria-hidden="true" />
              </button>
            </div>

            <form action={formAction} className="flex min-h-0 flex-1 flex-col">
              <div className="ap-panel-body flex flex-col gap-6">
                <input type="hidden" name="id" value={form.id} />

                <div className="ap-form-grid">
                  <label className="ap-field">
                    <span className="ap-label">{copy.title}</span>
                    <input
                      name="title"
                      value={form.title}
                      onChange={(event) => update("title", event.target.value)}
                      className="ap-input"
                      required
                    />
                  </label>
                  <label className="ap-field">
                    <span className="ap-label">{copy.slug}</span>
                    <input
                      name="slug"
                      value={form.slug}
                      onChange={(event) => update("slug", event.target.value)}
                      className="ap-input"
                      required
                    />
                  </label>
                  <label className="ap-field">
                    <span className="ap-label">{copy.toolSlug}</span>
                    <input
                      name="toolSlug"
                      value={form.toolSlug}
                      onChange={(event) => update("toolSlug", event.target.value)}
                      className="ap-input"
                      placeholder="password-generator"
                    />
                  </label>
                  <label className="ap-field">
                    <span className="ap-label">{copy.category}</span>
                    <select
                      name="category"
                      value={form.category}
                      onChange={(event) => update("category", event.target.value)}
                      className="ap-select"
                    >
                      <option value="">{copy.noneOptional}</option>
                      {CATEGORY_OPTIONS.map((value) => (
                        <option key={value} value={value}>
                          {value}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="ap-field">
                    <span className="ap-label">{copy.status}</span>
                    <select
                      name="status"
                      value={form.status}
                      onChange={(event) =>
                        update("status", event.target.value as "draft" | "published")
                      }
                      className="ap-select"
                    >
                      <option value="draft">{copy.statusDraft}</option>
                      <option value="published">{copy.statusPublished}</option>
                    </select>
                  </label>
                  <label className="ap-field">
                    <span className="ap-label">{copy.readingTime}</span>
                    <input
                      name="readingTimeMins"
                      type="number"
                      min={1}
                      value={form.readingTimeMins}
                      onChange={(event) => update("readingTimeMins", event.target.value)}
                      className="ap-input"
                    />
                  </label>
                </div>

                <div className="ap-field">
                  <label className="ap-label" htmlFor="cover-image">
                    {copy.coverImage}
                  </label>
                  <input
                    id="cover-image"
                    name="coverImageUrl"
                    value={form.coverImageUrl}
                    onChange={(event) => update("coverImageUrl", event.target.value)}
                    className="ap-input"
                    placeholder="https://…/cover.png"
                  />
                  {form.coverImageUrl ? (
                    <img
                      src={form.coverImageUrl}
                      alt=""
                      className="mt-3 h-28 w-full rounded-xl border border-[var(--ap-line)] object-cover"
                    />
                  ) : null}
                </div>

                <div className="ap-field">
                  <span className="ap-label flex flex-wrap items-center justify-between gap-2">
                    {copy.quickAnswer}
                    <span
                      className={
                        quickWords >= 45 && quickWords <= 60
                          ? "text-[var(--ap-success)]"
                          : "text-[var(--ap-warning)]"
                      }
                    >
                      {quickWords} {copy.quickAnswerWords}
                    </span>
                  </span>
                  <textarea
                    name="quickAnswer"
                    value={form.quickAnswer}
                    onChange={(event) => update("quickAnswer", event.target.value)}
                    rows={4}
                    className="ap-textarea"
                  />
                  <span className="ap-hint">{copy.quickAnswerHint}</span>
                </div>

                <div className="ap-form-grid">
                  <label className="ap-field">
                    <span className="ap-label flex items-center justify-between gap-2">
                      {copy.seoTitle}
                      <span className="ap-hint">{form.seoTitle.length}/60</span>
                    </span>
                    <input
                      name="seoTitle"
                      value={form.seoTitle}
                      onChange={(event) => update("seoTitle", event.target.value)}
                      className="ap-input"
                    />
                  </label>
                  <label className="ap-field">
                    <span className="ap-label flex items-center justify-between gap-2">
                      {copy.seoDescription}
                      <span className="ap-hint">{form.seoDescription.length}/155</span>
                    </span>
                    <textarea
                      name="seoDescription"
                      value={form.seoDescription}
                      onChange={(event) => update("seoDescription", event.target.value)}
                      rows={3}
                      className="ap-textarea"
                    />
                  </label>
                </div>

                <div className="ap-score-box">
                  <div className="ap-score-head">
                    <span>{copy.liveScore}</span>
                    <span className="ap-pill" data-tone={scoreTone(liveScore)}>
                      {liveScore}/100
                    </span>
                  </div>
                  <div className="ap-checks">
                    {checks.map((check, index) => (
                      <span
                        key={check.id}
                        className="ap-check"
                        data-ok={check.ok ? "true" : "false"}
                      >
                        {check.ok ? <Check aria-hidden="true" /> : null}
                        {checkLabels[index] ?? check.id}
                      </span>
                    ))}
                  </div>
                </div>

                <label className="ap-field">
                  <span className="ap-label">{copy.contentEditor}</span>
                  <textarea
                    name="content"
                    value={form.content}
                    onChange={(event) => update("content", event.target.value)}
                    rows={14}
                    className="ap-textarea ap-textarea--code"
                    placeholder={copy.contentPlaceholder}
                    required
                  />
                </label>

                <label className="ap-field">
                  <span className="ap-label">{copy.faqJson}</span>
                  <textarea
                    name="faqJson"
                    value={form.faqJson}
                    onChange={(event) => update("faqJson", event.target.value)}
                    rows={6}
                    className="ap-textarea ap-textarea--code"
                  />
                </label>

                {errorMessage ? (
                  <p role="alert" className="ap-alert ap-alert--error">
                    {errorMessage}
                  </p>
                ) : null}
                {state.status === "success" ? (
                  <p role="status" className="ap-alert ap-alert--success">
                    {copy.saved}
                  </p>
                ) : null}
              </div>

              <div className="ap-panel-foot">
                <button type="button" onClick={closeEditor} className="ap-btn ap-btn--ghost">
                  {copy.cancel}
                </button>
                <SubmitButton copy={copy} />
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
