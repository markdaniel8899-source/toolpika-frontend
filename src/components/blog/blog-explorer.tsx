"use client";

/* eslint-disable @next/next/no-img-element */

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Search } from "lucide-react";

import { Link } from "@/i18n/navigation";

export interface BlogPost {
  id: string;
  slug: string;
  title: string;
  content: string;
  status: string;
  seo_title: string | null;
  seo_description: string | null;
  seo_score: number | null;
  views: number;
  published_at: string | null;
  created_at: string;
  updated_at: string;
  tool_slug: string | null;
  category: string | null;
  cover_image_url: string | null;
  quick_answer: string | null;
  reading_time_mins: number | null;
}

const POSTS_PER_PAGE = 6;

const CATEGORIES = [
  { key: "all", label: "All" },
  { key: "security", label: "Security" },
  { key: "image", label: "Images" },
  { key: "converter", label: "Converters" },
  { key: "code", label: "Code" },
  { key: "calculator", label: "Calculators" },
  { key: "text", label: "Text" },
] as const;

const LABELS: Record<string, string> = Object.fromEntries(
  CATEGORIES.map(({ key, label }) => [key, label]),
);

function formatDate(value: string | null, locale: string): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(locale, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function readTime(post: BlogPost): number {
  return post.reading_time_mins ?? 5;
}

/**
 * Compact blog index: one slim toolbar, a featured/latest split and a
 * three-column article grid. Search and category filtering happen instantly
 * in the browser, with no server round trip.
 */
export function BlogExplorer({
  posts,
  locale,
}: {
  posts: BlogPost[];
  locale: string;
}) {
  const t = useTranslations("blog");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<string>("all");
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return posts.filter((post) => {
      if (category !== "all" && post.category !== category) return false;
      if (!query) return true;
      return [post.title, post.quick_answer, post.seo_description, post.category]
        .join(" ")
        .toLowerCase()
        .includes(query);
    });
  }, [posts, search, category]);

  const featured = filtered[0];
  const latest = filtered.slice(1, 5);
  const gridPosts = filtered.slice(5);
  const totalPages = Math.max(1, Math.ceil(gridPosts.length / POSTS_PER_PAGE));
  const currentPage = Math.min(page, totalPages);
  const visiblePosts = gridPosts.slice(
    (currentPage - 1) * POSTS_PER_PAGE,
    currentPage * POSTS_PER_PAGE,
  );

  function selectCategory(next: string) {
    setCategory(next);
    setPage(1);
  }

  return (
    <>
      <div className="py-6 border-b border-border flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-4">
          <h1 className="text-2xl font-bold text-foreground">{t("blogTitle")}</h1>
          <nav className="flex flex-wrap gap-2" aria-label={t("filterAll")}>
            {CATEGORIES.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => selectCategory(item.key)}
                aria-pressed={category === item.key}
                className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                  category === item.key
                    ? "border-indigo-600 bg-indigo-600 text-white"
                    : "border-border bg-card text-muted-foreground hover:border-indigo-300 hover:text-foreground"
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>
        </div>

        <label className="relative flex min-w-[220px] flex-1 items-center sm:max-w-xs">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3 h-4 w-4 text-muted-foreground"
          />
          <span className="sr-only">{t("blogTitle")}</span>
          <input
            type="search"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            placeholder="Search guides..."
            className="h-10 w-full rounded-xl border border-border bg-card pl-9 pr-3 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-indigo-500"
          />
        </label>
      </div>

      <section className="mb-12 mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="lg:col-span-7">
          {featured ? (
            <Link
              href={`/blog/${featured.slug}`}
              className="group relative block min-h-[380px] overflow-hidden rounded-2xl border border-border bg-card shadow-xs"
            >
              {featured.cover_image_url ? (
                <img
                  src={featured.cover_image_url}
                  alt=""
                  className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                />
              ) : null}
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-900/40 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-6 sm:p-8">
                {featured.category ? (
                  <span className="inline-flex rounded-full bg-white/90 px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-slate-900">
                    {LABELS[featured.category] ?? featured.category}
                  </span>
                ) : null}
                <h2 className="mt-4 text-2xl font-bold tracking-tight text-white">
                  {featured.title}
                </h2>
                <p className="mt-3 text-sm text-slate-200">
                  {formatDate(featured.published_at ?? featured.created_at, locale)} •{" "}
                  {readTime(featured)} min read
                </p>
              </div>
            </Link>
          ) : (
            <div className="flex min-h-[380px] items-center justify-center rounded-2xl border border-border bg-card text-sm text-muted-foreground">
              {t("noPosts")}
            </div>
          )}
        </div>

        <div className="lg:col-span-5">
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            {t("latestPosts")}
          </h2>
          <div className="space-y-4">
            {latest.map((post) => (
              <Link
                key={post.id}
                href={`/blog/${post.slug}`}
                className="flex items-center gap-3.5 rounded-xl transition-colors hover:bg-slate-50 dark:hover:bg-slate-900/40"
              >
                {post.cover_image_url ? (
                  <img
                    src={post.cover_image_url}
                    alt=""
                    className="h-[72px] w-[72px] shrink-0 rounded-xl object-cover"
                  />
                ) : (
                  <span className="h-[72px] w-[72px] shrink-0 rounded-xl bg-slate-100 dark:bg-slate-800" />
                )}
                <span className="min-w-0">
                  <span className="block text-sm font-semibold leading-snug text-foreground line-clamp-2">
                    {post.title}
                  </span>
                  <span className="mt-1 block text-xs text-muted-foreground">
                    {formatDate(post.published_at ?? post.created_at, locale)} •{" "}
                    {readTime(post)} min read
                  </span>
                </span>
              </Link>
            ))}
            {latest.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("noPosts")}</p>
            ) : null}
          </div>
        </div>
      </section>

      <section>
        <h2 className="mb-6 text-lg font-semibold tracking-tight text-foreground">
          {t("recentArticles")}
        </h2>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {visiblePosts.map((post) => (
            <article
              key={post.id}
              className="group overflow-hidden rounded-xl border border-border bg-card shadow-xs transition-colors hover:border-indigo-300"
            >
              <Link
                href={`/blog/${post.slug}`}
                className="relative block aspect-[1200/630] overflow-hidden bg-slate-100 dark:bg-slate-800"
              >
                {post.cover_image_url ? (
                  <img
                    src={post.cover_image_url}
                    alt=""
                    className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                ) : null}
                {post.category ? (
                  <span className="absolute left-3 top-3 rounded-full bg-white/90 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-900">
                    {LABELS[post.category] ?? post.category}
                  </span>
                ) : null}
              </Link>
              <div className="p-5">
                <Link href={`/blog/${post.slug}`} className="block">
                  <h3 className="text-lg font-semibold tracking-tight text-foreground line-clamp-2 group-hover:text-indigo-600">
                    {post.title}
                  </h3>
                </Link>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground line-clamp-2">
                  {post.quick_answer ?? post.seo_description ?? ""}
                </p>
                <p className="mt-4 text-xs text-muted-foreground">
                  {formatDate(post.published_at ?? post.created_at, locale)} •{" "}
                  {readTime(post)} min read
                </p>
              </div>
            </article>
          ))}
        </div>

        {visiblePosts.length === 0 ? (
          <p className="mt-6 text-sm text-muted-foreground">{t("noPosts")}</p>
        ) : null}

        {totalPages > 1 ? (
          <nav className="mt-10 flex items-center justify-center gap-2" aria-label="Pagination">
            {Array.from({ length: totalPages }, (_, index) => index + 1).map((number) => (
              <button
                key={number}
                type="button"
                onClick={() => setPage(number)}
                aria-current={number === currentPage ? "page" : undefined}
                className={`flex h-9 w-9 items-center justify-center rounded-lg border text-sm font-medium ${
                  number === currentPage
                    ? "border-indigo-600 bg-indigo-600 text-white"
                    : "border-border bg-card text-foreground hover:border-indigo-300"
                }`}
              >
                {number}
              </button>
            ))}
          </nav>
        ) : null}
      </section>
    </>
  );
}
