import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { localizedAlternates } from "@/lib/seo/alternates";
import { JsonLdScripts } from "@/components/seo/json-ld";
import { buildWebPageSchemas } from "@/lib/seo/json-ld";
import { getSiteUrl } from "@/lib/site-url";
import { createClient } from "@/lib/supabase/server";
import { getTool } from "@/lib/tools/registry";

type LocalePageProps = { params: Promise<{ locale: string }> };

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

const CATEGORY_LABELS: Record<string, string> = {
  text: "Text",
  image: "Images",
  file: "Files",
  code: "Code",
  converter: "Converters",
  calculator: "Calculators",
  security: "Security",
};

const CATEGORY_ORDER: string[] = [
  "converter",
  "image",
  "calculator",
  "code",
  "security",
  "text",
  "file",
];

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

export default async function BlogIndexPage({
  params,
}: LocalePageProps) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "blog" });

  const supabase = await createClient();
  const { data: posts } = await supabase
    .from("posts")
    .select("*")
    .eq("status", "published")
    .order("published_at", { ascending: false });

  const postList: BlogPost[] = posts ?? [];
  const featured = postList[0];
  const rest = postList.slice(1);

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

      {/* Hero */}
      <section className="tp-page-hero">
        <div className="tp-page-hero-grid">
          <div className="tp-page-title">
            <p className="tp-eyebrow">{t("blogEyebrow")}</p>
            <h1>{t("blogTitle")}</h1>
            <p>{t("blogDescription")}</p>
          </div>
          <span className="tp-page-count">{postList.length}</span>
        </div>
      </section>

      {/* Category filter pills */}
      <section className="mb-10">
        <div className="flex flex-wrap gap-2">
          <button
            className="tp-filter-pill tp-filter-pill-active"
            aria-pressed="true"
          >
            {t("filterAll")}
          </button>
          {CATEGORY_ORDER.map((key) => {
            const label = CATEGORY_LABELS[key];
            if (!label) return null;
            return (
              <button key={key} className="tp-filter-pill">
                {label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Featured article */}
      {featured && (
        <section className="mb-12 rounded-[16px] border border-[var(--border)] bg-[var(--surface)] p-0 overflow-hidden shadow-sm">
          <div className="grid sm:grid-cols-12 gap-0">
            <div className="sm:col-span-4 relative">
              {featured.cover_image_url ? (
                <div className="relative aspect-[1200/630] overflow-hidden">
                  <img
                    src={featured.cover_image_url}
                    alt={featured.title}
                    className="absolute inset-0 w-full h-full object-cover"
                    loading="lazy"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[var(--bg)]/80 via-[var(--bg)]/20 to-transparent" />
                  <span className="absolute bottom-4 left-4 inline-flex items-center gap-1.5 rounded-[6px] border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-[10px] font-semibold text-[var(--muted)] uppercase tracking-[0.1em]">
                    {CATEGORY_LABELS[featured.category ?? ""] ?? featured.category}
                  </span>
                </div>
              ) : (
                <div className="aspect-[1200/630] border border-[var(--border)] bg-[var(--surface-2)] flex items-center justify-center text-[var(--muted)]">
                  {t("noCoverImage")}
                </div>
              )}
            </div>
            <div className="sm:col-span-8 p-6 sm:p-8 flex flex-col justify-center">
              {featured.category && (
                <span className="inline-flex items-center gap-1.5 rounded-[6px] border border-[var(--border)]/50 bg-[var(--surface-2)] px-2.5 py-1 text-[10px] font-semibold text-[var(--muted)] uppercase tracking-[0.1em]">
                  {CATEGORY_LABELS[featured.category ?? ""] ?? featured.category}
                </span>
              )}
              <a
                href={`/${locale}/blog/${featured.slug}`}
                className="mt-3 block"
              >
                <h2 className="font-display text-[28px] font-bold tracking-[-0.03em] leading-[1.2] text-[var(--text)] hover:text-[var(--accent)] transition-colors">
                  {featured.title}
                </h2>
              </a>
              <div className="mt-4 text-[14px] leading-[1.6] text-[var(--muted)]">
                {featured.quick_answer ?? featured.seo_description ?? ""}
              </div>
              <div className="mt-6 flex flex-wrap items-center gap-3 text-[11px] text-[var(--muted)]">
                <span className="flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-[var(--muted)]" />
                  <span>{featured.reading_time_mins ?? 5} min read</span>
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-[var(--muted)]" />
                  <span>
                    {new Date(featured.published_at ?? featured.created_at).toLocaleDateString(
                      undefined,
                      { month: "short", day: "numeric", year: "numeric" },
                    )}
                  </span>
                </span>
                {featured.tool_slug && (
                  <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] border border-[color-mix(in_srgb,var(--accent)30%,var(--border))] bg-[color-mix(in_srgb,var(--accent)8%,var(--bg))] text-[var(--accent)] font-medium text-[11px]">
                    → {getTool(featured.tool_slug)?.title ?? "Try tool"}
                  </span>
                )}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Grid of remaining articles */}
      <section>
        <h2 className="font-display text-[18px] font-semibold tracking-[-0.02em] mb-6 text-[var(--text)]">
          {t("recentArticles")}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {rest.map((post) => {
            const tool = post.tool_slug ? getTool(post.tool_slug) : null;
            return (
              <article
                key={post.id}
                className="group rounded-[14px] border border-[var(--border)] bg-[var(--surface)] p-0 overflow-hidden shadow-sm hover:border-[var(--accent)]/50 transition-all duration-[220ms]"
              >
                <div className="relative aspect-[1200/630] overflow-hidden">
                  {post.cover_image_url ? (
                    <a href={`/${locale}/blog/${post.slug}`}>
                      <img
                        src={post.cover_image_url}
                        alt={post.title}
                        className="absolute inset-0 w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-[500ms]"
                        loading="lazy"
                      />
                    </a>
                  ) : (
                    <div className="absolute inset-0 w-full h-full border border-[var(--border)] bg-[var(--surface-2)] flex items-center justify-center text-[var(--muted)]">
                      {t("noCoverImage")}
                    </div>
                  )}
                  <span className="absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-[6px] border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 text-[9px] font-semibold text-[var(--muted)] uppercase tracking-[0.1em]">
                    {CATEGORY_LABELS[post.category ?? ""] ?? post.category}
                  </span>
                </div>
                <div className="mt-4 p-4">
                  <a
                    href={`/${locale}/blog/${post.slug}`}
                    className="block"
                  >
                    <h3 className="font-display text-[17px] font-bold tracking-[-0.02em] leading-[1.3] text-[var(--text)] group-hover:text-[var(--accent)] transition-colors">
                      {post.title}
                    </h3>
                  </a>
                  <p className="mt-2.5 text-[12.5px] leading-[1.5] text-[var(--muted)] line-clamp-2">
                    {post.quick_answer ?? post.seo_description ?? ""}
                  </p>
                  <div className="mt-4 flex flex-wrap items-center gap-2 text-[10.5px] text-[var(--muted)]">
                    <span className="flex items-center gap-1">
                      <span className="w-1 h-1 rounded-full bg-[var(--muted)]" />
                      <span>{post.reading_time_mins ?? 5} min read</span>
                    </span>
                    {post.tool_slug && tool && (
                      <span className="flex items-center gap-1 rounded-[4px] border border-[color-mix(in_srgb,var(--accent)30%,var(--border))] bg-[color-mix(in_srgb,var(--accent)6%,var(--bg))] px-2 py-0.5 text-[var(--accent)] font-medium">
                        → {tool.title}
                      </span>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </main>
  );
}
