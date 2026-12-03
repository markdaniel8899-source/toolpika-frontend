/* eslint-disable @next/next/no-img-element */
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { localizedAlternates } from "@/lib/seo/alternates";
import { JsonLdScripts } from "@/components/seo/json-ld";
import { buildWebPageSchemas } from "@/lib/seo/json-ld";
import { getSiteUrl } from "@/lib/site-url";
import { createClient } from "@/lib/supabase/server";
import { Link } from "@/i18n/navigation";

type LocalePageProps = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ category?: string; page?: string }>;
};

interface BlogPost {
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

const CATEGORY_LABELS: Record<string, string> = {
  security: "Security",
  image: "Images",
  converter: "Converters",
  code: "Code",
  calculator: "Calculators",
  text: "Text",
};

const CATEGORY_ORDER = ["all", "security", "image", "converter", "code", "calculator", "text"];

export async function generateMetadata({ params }: LocalePageProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "blog" });
  return {
    title: t("blogTitle"),
    description: t("blogDescription"),
    alternates: localizedAlternates(locale, "/blog"),
  };
}

export const revalidate = 3600;

function formatDate(value: string | null, locale: string): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(locale, { month: "short", day: "numeric", year: "numeric" });
}

function readTime(post: BlogPost): number {
  return post.reading_time_mins ?? 5;
}

function postHref(slug: string): string {
  return `/blog/${slug}`;
}

function categoryHref(category: string): string {
  return category === "all" ? "/blog" : `/blog?category=${category}`;
}

export default async function BlogIndexPage({ params, searchParams }: LocalePageProps) {
  const { locale } = await params;
  const { category = "all", page = "1" } = await searchParams;
  const t = await getTranslations({ locale, namespace: "blog" });

  const supabase = await createClient();
  const { data: posts } = await supabase
    .from("posts")
    .select("*")
    .eq("status", "published")
    .order("published_at", { ascending: false });

  const activeCategory = CATEGORY_LABELS[category] ? category : "all";
  const allPosts: BlogPost[] = posts ?? [];
  const filtered = activeCategory === "all"
    ? allPosts
    : allPosts.filter((post) => post.category === activeCategory);

  const featured = filtered[0];
  const latest = filtered.slice(1, 5);
  const gridPosts = filtered.slice(5);
  const pageNumber = Math.max(1, Math.min(Number(page) || 1, Math.max(1, Math.ceil(gridPosts.length / POSTS_PER_PAGE))));
  const totalPages = Math.max(1, Math.ceil(gridPosts.length / POSTS_PER_PAGE));
  const visiblePosts = gridPosts.slice((pageNumber - 1) * POSTS_PER_PAGE, pageNumber * POSTS_PER_PAGE);

  const schemas = buildWebPageSchemas({
    locale,
    siteUrl: getSiteUrl(),
    path: "/blog",
    name: t("blogTitle"),
    description: t("blogDescription"),
  });

  return (
    <main className="tp-container" style={{ paddingBottom: 80 }}>
      <JsonLdScripts schemas={schemas} />

      <section className="tp-page-hero">
        <div className="tp-page-hero-grid">
          <div className="tp-page-title">
            <p className="tp-eyebrow">{t("blogEyebrow")}</p>
            <h1>{t("blogTitle")}</h1>
            <p>{t("blogDescription")}</p>
          </div>
          <span className="tp-page-count">{filtered.length}</span>
        </div>
      </section>

      {/* Featured post + latest posts */}
      <section className="mb-12 grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="lg:col-span-7">
          {featured ? (
            <Link
              href={postHref(featured.slug)}
              className="group relative block min-h-[380px] overflow-hidden rounded-2xl border border-slate-200 bg-slate-900 shadow-sm"
            >
              {featured.cover_image_url ? (
                <img
                  src={featured.cover_image_url}
                  alt={featured.title}
                  className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                />
              ) : null}
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-900/40 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-6 sm:p-8">
                {featured.category ? (
                  <span className="inline-flex rounded-full bg-white/90 px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-slate-900">
                    {CATEGORY_LABELS[featured.category] ?? featured.category}
                  </span>
                ) : null}
                <h2 className="mt-4 font-sans text-2xl font-bold tracking-tight text-white">
                  {featured.title}
                </h2>
                <p className="mt-3 text-sm text-slate-200">
                  {formatDate(featured.published_at ?? featured.created_at, locale)} • {readTime(featured)} min read
                </p>
              </div>
            </Link>
          ) : (
            <div className="flex min-h-[380px] items-center justify-center rounded-2xl border border-slate-200 bg-white text-sm text-slate-500">
              {t("noPosts")}
            </div>
          )}
        </div>

        <div className="lg:col-span-5">
          <h2 className="mb-4 font-sans text-sm font-semibold uppercase tracking-wider text-slate-500">
            {t("latestPosts")}
          </h2>
          <div className="space-y-4">
            {latest.map((post) => (
              <Link
                key={post.id}
                href={postHref(post.slug)}
                className="flex items-center gap-3.5 rounded-xl transition-colors hover:bg-slate-50"
              >
                {post.cover_image_url ? (
                  <img
                    src={post.cover_image_url}
                    alt={post.title}
                    className="h-[72px] w-[72px] shrink-0 rounded-xl object-cover"
                  />
                ) : (
                  <span className="h-[72px] w-[72px] shrink-0 rounded-xl bg-slate-100" />
                )}
                <span className="min-w-0">
                  <span className="block font-sans text-sm font-semibold leading-snug text-slate-900 line-clamp-2">
                    {post.title}
                  </span>
                  <span className="mt-1 block text-xs text-slate-500">
                    {formatDate(post.published_at ?? post.created_at, locale)} • {readTime(post)} min read
                  </span>
                </span>
              </Link>
            ))}
            {latest.length === 0 ? (
              <p className="text-sm text-slate-500">{t("noPosts")}</p>
            ) : null}
          </div>
        </div>
      </section>

      {/* Category filters */}
      <nav className="mb-8 flex flex-wrap gap-2" aria-label={t("filterAll")}>
        {CATEGORY_ORDER.map((key) => {
          const active = key === activeCategory;
          return (
            <Link
              key={key}
              href={categoryHref(key)}
              aria-current={active ? "page" : undefined}
              className={`tp-filter-pill${active ? " tp-filter-pill-active" : ""}`}
            >
              {key === "all" ? t("filterAll") : CATEGORY_LABELS[key]}
            </Link>
          );
        })}
      </nav>

      {/* Grid */}
      <section>
        <h2 className="mb-6 font-sans text-lg font-semibold tracking-tight text-slate-900">
          {t("recentArticles")}
        </h2>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {visiblePosts.map((post) => (
            <article
              key={post.id}
              className="group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition-colors hover:border-indigo-300"
            >
              <Link href={postHref(post.slug)} className="block relative aspect-[1200/630] overflow-hidden bg-slate-100">
                {post.cover_image_url ? (
                  <img
                    src={post.cover_image_url}
                    alt={post.title}
                    className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                ) : null}
                {post.category ? (
                  <span className="absolute left-3 top-3 rounded-full bg-white/90 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-900">
                    {CATEGORY_LABELS[post.category] ?? post.category}
                  </span>
                ) : null}
              </Link>
              <div className="p-5">
                <Link href={postHref(post.slug)} className="block">
                  <h3 className="font-sans text-lg font-semibold tracking-tight text-slate-900 line-clamp-2 group-hover:text-indigo-600">
                    {post.title}
                  </h3>
                </Link>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 line-clamp-2">
                  {post.quick_answer ?? post.seo_description ?? ""}
                </p>
                <p className="mt-4 text-xs text-slate-500">
                  {formatDate(post.published_at ?? post.created_at, locale)} • {readTime(post)} min read
                </p>
              </div>
            </article>
          ))}
        </div>

        {visiblePosts.length === 0 ? (
          <p className="mt-6 text-sm text-slate-500">{t("noPosts")}</p>
        ) : null}

        {totalPages > 1 ? (
          <nav className="mt-10 flex items-center justify-center gap-2" aria-label="Pagination">
            {Array.from({ length: totalPages }, (_, index) => index + 1).map((number) => (
              <Link
                key={number}
                href={`/blog?${new URLSearchParams({ ...(activeCategory !== "all" ? { category: activeCategory } : {}), page: String(number) }).toString()}`}
                aria-current={number === pageNumber ? "page" : undefined}
                className={`flex h-9 w-9 items-center justify-center rounded-lg border text-sm font-medium ${
                  number === pageNumber
                    ? "border-indigo-600 bg-indigo-600 text-white"
                    : "border-slate-200 bg-white text-slate-700 hover:border-indigo-300"
                }`}
              >
                {number}
              </Link>
            ))}
          </nav>
        ) : null}
      </section>
    </main>
  );
}
