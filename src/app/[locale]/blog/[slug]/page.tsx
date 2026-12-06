/* eslint-disable @next/next/no-img-element -- Cover images come from R2/Pixabay URLs outside next/image remotePatterns. */
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { localizedAlternates } from "@/lib/seo/alternates";
import { JsonLdScripts } from "@/components/seo/json-ld";
import { getSiteUrl } from "@/lib/site-url";
import { createClient } from "@/lib/supabase/server";
import { getVisibleTool, getVisibleTools } from "@/lib/tools/visibility";
import { Link } from "@/i18n/navigation";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";

type LocalePageProps = { params: Promise<{ locale: string; slug: string }> };

const CATEGORY_LABELS: Record<string, string> = {
  text: "Text",
  image: "Images",
  file: "Files",
  code: "Code",
  converter: "Converters",
  calculator: "Calculators",
  security: "Security",
};

function extractHeadings(html: string): { level: number; text: string }[] {
  const headings: { level: number; text: string }[] = [];
  for (const match of html.matchAll(/<h2[^>]*>(.*?)<\/h2>/gi)) {
    headings.push({ level: 2, text: match[1].replace(/<[^>]+>/g, "").trim() });
  }
  return headings;
}

function readingTime(html: string): number {
  const text = html.replace(/<[^>]+>/g, " ");
  return Math.max(1, Math.round(text.trim().split(/\s+/).length / 200));
}

/** Break a long answer into short, readable points. */
function toPoints(text: string | null): string[] {
  if (!text?.trim()) return [];
  return text
    .replace(/([.!?])\s+/g, "$1|")
    .split("|")
    .map((point) => point.trim())
    .filter(Boolean)
    .slice(0, 5);
}

/** Give each h2 a stable id so the table of contents actually navigates. */
function withHeadingIds(html: string): string {
  let index = 0;
  return html.replace(
    /<h2([^>]*)>/gi,
    (_match, attrs: string) => `<h2${attrs} id="heading-${index++}">`,
  );
}

export async function generateMetadata({ params }: LocalePageProps): Promise<Metadata> {
  const { locale, slug } = await params;
  const t = await getTranslations({ locale, namespace: "blog" });

  const supabase = await createClient();
  const { data: post } = await supabase
    .from("posts")
    .select("*")
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle();

  return {
    title: post ? post.seo_title || post.title : t("blogTitle"),
    description: post ? post.seo_description || "" : t("blogDescription"),
    alternates: localizedAlternates(locale, `/blog/${slug}`),
    openGraph: post
      ? {
          title: post.seo_title || post.title,
          description: post.seo_description || "",
          images: post.cover_image_url ? [{ url: post.cover_image_url }] : [],
        }
      : undefined,
  };
}

export const revalidate = 3600;
export const dynamicParams = true;

export default async function BlogArticlePage({ params }: LocalePageProps) {
  const { locale, slug } = await params;
  const t = await getTranslations({ locale, namespace: "blog" });

  const supabase = await createClient();
  const { data: post, error } = await supabase
    .from("posts")
    .select("*")
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle();

  if (error || !post) {
    return (
      <main className="tp-container">
        <div className="tp-card mx-auto mt-16 max-w-2xl p-6 sm:p-10">
          <h1 className="text-2xl font-bold text-foreground">{t("postNotFound")}</h1>
          <p className="mt-3 text-sm text-muted-foreground">
            {t("postNotFoundDescription")}
          </p>
          <Link href="/blog" className="tp-text-link mt-6 inline-block">
            {t("backToBlog")}
          </Link>
        </div>
      </main>
    );
  }

  const headings = extractHeadings(post.content);
  const contentHtml = withHeadingIds(post.content);
  const quickPoints = toPoints(post.quick_answer);
  const faqs: Array<{ question: string; answer: string }> =
    Array.isArray(post.faq_json) ? post.faq_json : [];
  const tool = post.tool_slug ? await getVisibleTool(post.tool_slug) : null;
  const pageSources: Array<{ title: string; url: string }> =
    Array.isArray(post.sources_json) ? post.sources_json : [];
  const categoryLabel = post.category
    ? CATEGORY_LABELS[post.category] ?? post.category
    : "";

  const visibleTools = await getVisibleTools();
  const sameCategory = visibleTools.filter(
    (candidate) =>
      candidate.category === post.category && candidate.slug !== post.tool_slug,
  );
  const others = visibleTools.filter(
    (candidate) =>
      candidate.slug !== post.tool_slug &&
      !sameCategory.some((item) => item.slug === candidate.slug),
  );
  const relatedTools = [...sameCategory, ...others].slice(0, 4);

  const articleSchema = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: post.seo_title || post.title,
    description: post.seo_description || post.quick_answer || "",
    image: post.cover_image_url ? [`${getSiteUrl()}${post.cover_image_url}`] : undefined,
    datePublished: post.published_at,
    dateModified: post.updated_at,
    author: { "@type": "Organization", name: "Toolpika" },
    publisher: {
      "@type": "Organization",
      name: "Toolpika",
      logo: { "@type": "ImageObject", url: `${getSiteUrl()}/logo.png` },
    },
  };

  const faqSchema = faqs.length
    ? {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: faqs.map((faq) => ({
          "@type": "Question",
          name: faq.question,
          acceptedAnswer: { "@type": "Answer", text: faq.answer },
        })),
      }
    : null;

  const published = new Date(post.published_at ?? post.created_at).toLocaleDateString(
    locale,
    { month: "long", day: "numeric", year: "numeric" },
  );

  return (
    <main className="tp-container" style={{ paddingBottom: 80 }}>
      <JsonLdScripts
        schemas={[
          articleSchema as Record<string, unknown>,
          ...(faqSchema ? [faqSchema as Record<string, unknown>] : []),
        ]}
      />

      <Breadcrumbs
        className="mt-8"
        items={[
          { label: t("home"), href: "/" },
          { label: t("blog"), href: "/blog" },
          { label: categoryLabel || post.title },
        ]}
      />

      <div className="mt-6 grid gap-8 lg:grid-cols-12">
        {/* One continuous editorial sheet - no disconnected boxes. */}
        <article className="min-w-0 lg:col-span-8">
          <div className="bg-card border border-border rounded-2xl p-6 sm:p-10 shadow-xs">
            <header>
              <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-foreground">
                {post.title}
              </h1>
              <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <time dateTime={post.published_at ?? undefined}>{published}</time>
                <span aria-hidden="true">•</span>
                <span>
                  {t("readTime", {
                    minutes: post.reading_time_mins ?? readingTime(post.content),
                  })}
                </span>
                <span aria-hidden="true">•</span>
                <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                  {t("verifiedGuide")}
                </span>
              </div>
            </header>

            {post.cover_image_url ? (
              <img
                src={post.cover_image_url}
                alt=""
                className="aspect-[1200/630] w-full rounded-xl object-cover my-6"
              />
            ) : null}

            {quickPoints.length > 0 ? (
              <section className="bg-indigo-50/60 dark:bg-indigo-950/30 border-l-4 border-indigo-600 rounded-r-xl p-5 my-6">
                <h2 className="text-base font-bold text-foreground">{t("quickAnswer")}</h2>
                <ol className="mt-3 flex flex-col gap-2.5">
                  {quickPoints.map((point, index) => (
                    <li key={index} className="flex items-start gap-3">
                      <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-indigo-600 text-[10px] font-bold tabular-nums text-white">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <span className="text-sm leading-relaxed text-foreground">
                        {point}
                      </span>
                    </li>
                  ))}
                </ol>
              </section>
            ) : null}

            {tool && post.tool_slug ? (
              <Link
                href={`/tools/${tool.slug}`}
                className="my-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-slate-50/60 dark:bg-slate-900/40 px-4 py-3 text-sm font-medium text-indigo-600 dark:text-indigo-400 hover:border-indigo-300"
              >
                <span>Try {tool.title} Free in Browser</span>
                <span aria-hidden="true">→</span>
              </Link>
            ) : null}

            <div
              className="blog-article"
              dangerouslySetInnerHTML={{ __html: contentHtml }}
            />

            {faqs.length > 0 ? (
              <section className="mt-10">
                <h2 className="text-2xl font-bold tracking-tight text-foreground">
                  {t("frequentlyAsked")}
                </h2>
                <div className="mt-4 flex flex-col gap-2">
                  {faqs.map((faq, index) => (
                    <details
                      key={index}
                      className="group rounded-xl border border-border bg-card"
                    >
                      <summary className="cursor-pointer list-none px-4 py-3 text-sm font-medium text-foreground hover:text-indigo-600">
                        {faq.question}
                      </summary>
                      <p className="px-4 pb-3 text-sm leading-relaxed text-muted-foreground">
                        {faq.answer}
                      </p>
                    </details>
                  ))}
                </div>
              </section>
            ) : null}

            {pageSources.length > 0 ? (
              <section className="mt-10">
                <h2 className="text-2xl font-bold tracking-tight text-foreground">
                  {t("verifiedSources")}
                </h2>
                <ol className="mt-4 flex flex-col gap-2">
                  {pageSources.map((source, index) => (
                    <li key={index} className="text-sm leading-relaxed">
                      <a
                        href={source.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-indigo-600 dark:text-indigo-400 underline underline-offset-4"
                      >
                        [{index + 1}] {source.title} ↗
                      </a>
                    </li>
                  ))}
                </ol>
              </section>
            ) : null}

            {tool ? (
              <section className="mt-10 rounded-xl bg-indigo-600 px-6 py-8 text-center text-white">
                <h2 className="text-lg font-semibold">{t("readyToTry")}</h2>
                <p className="mt-2 text-sm text-indigo-100">
                  {t("tryToolDescription", { tool: tool.title })}
                </p>
                <Link
                  href={`/tools/${tool.slug}`}
                  className="mt-5 inline-flex rounded-lg bg-white px-4 py-2 text-sm font-semibold text-indigo-700 hover:bg-indigo-50"
                >
                  {t("openTool")} →
                </Link>
              </section>
            ) : null}
          </div>
        </article>

        <aside className="min-w-0 lg:col-span-4">
          <div className="sticky top-24 flex flex-col gap-6">
            {headings.length > 0 ? (
              <div className="rounded-xl border border-border bg-card p-5 shadow-xs">
                <h2 className="mb-4 text-xs font-semibold tracking-wider text-muted-foreground">
                  {t("onThisPage")}
                </h2>
                <ol className="flex flex-col gap-1">
                  {headings.map((heading, index) => (
                    <li key={index}>
                      <a
                        href={`#heading-${index}`}
                        className="flex gap-2.5 rounded-lg px-2.5 py-2 text-[13px] leading-snug text-muted-foreground transition-colors hover:bg-slate-50 dark:hover:bg-slate-900/40 hover:text-indigo-600"
                      >
                        <span className="shrink-0 font-semibold tabular-nums text-indigo-600">
                          {String(index + 1).padStart(2, "0")}
                        </span>
                        <span>{heading.text}</span>
                      </a>
                    </li>
                  ))}
                </ol>
              </div>
            ) : null}

            {tool ? (
              <div className="rounded-xl border border-border bg-card p-5 shadow-xs">
                <h2 className="text-lg font-semibold tracking-tight text-foreground">
                  {t("launchToolTitle", { tool: tool.title })}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {tool.description}
                </p>
                <Link
                  href={`/tools/${tool.slug}`}
                  className="tp-btn tp-btn-primary mt-5 w-full"
                >
                  {t("openTool")}
                </Link>
              </div>
            ) : null}

            <div className="rounded-xl border border-border bg-card p-5 shadow-xs">
              <h2 className="mb-4 text-xs font-semibold tracking-wider text-muted-foreground">
                {t("relatedTools")}
              </h2>
              <div className="flex flex-col gap-2.5">
                {relatedTools.map((related, index) => (
                  <Link
                    key={related.slug}
                    href={`/tools/${related.slug}`}
                    className="flex items-center gap-2.5 rounded-xl border border-border px-3 py-2.5 transition-colors hover:border-indigo-300"
                  >
                    <span className="shrink-0 text-[11px] font-bold tabular-nums text-indigo-600">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-foreground">
                      {related.title}
                    </span>
                    <span className="shrink-0 text-[11px] font-semibold text-indigo-600">
                      →
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </aside>
      </div>

      <style>{`
        .blog-article { font-family: var(--font-inter), system-ui, sans-serif; color: var(--text); }
        .blog-article h2 {
          font-size: 1.5rem; font-weight: 700; letter-spacing: -0.02em;
          color: var(--text); margin-top: 2.5rem; margin-bottom: 1rem;
        }
        .blog-article h3 {
          font-size: 1.125rem; font-weight: 600; color: var(--text);
          margin-top: 1.5rem; margin-bottom: 0.625rem;
        }
        .blog-article p { font-size: 1rem; line-height: 1.75; color: var(--text); margin-bottom: 1.25rem; }
        .blog-article ol { counter-reset: blog-point; list-style: none; margin: 0 0 1.5rem; padding: 0; }
        .blog-article ol > li {
          counter-increment: blog-point; position: relative;
          margin-bottom: 0.85rem; padding-left: 2.5rem; line-height: 1.7;
        }
        .blog-article ol > li::before {
          content: counter(blog-point, decimal-leading-zero);
          position: absolute; left: 0; top: 0.15rem;
          display: grid; width: 1.75rem; height: 1.75rem; place-items: center;
          border-radius: 999px; background: var(--accent-soft); color: var(--accent);
          font-size: 11px; font-weight: 700; font-variant-numeric: tabular-nums;
        }
        .blog-article ul { list-style: none; margin: 0 0 1.5rem; padding: 0 0 0 0.35rem; }
        .blog-article ul > li { position: relative; margin-bottom: 0.6rem; padding-left: 1.5rem; line-height: 1.7; }
        .blog-article ul > li::before {
          content: ""; position: absolute; left: 0.15rem; top: 0.7rem;
          width: 0.45rem; height: 0.45rem; border-radius: 999px; background: var(--accent);
        }
        .blog-article li { color: var(--text); }
        .blog-article code {
          background: var(--surface-2); color: var(--accent);
          padding: 0.125rem 0.375rem; border-radius: 6px; font-size: 0.875rem;
          font-family: var(--font-mono, ui-monospace, monospace);
        }
        .blog-article sup { font-size: 0.7em; line-height: 0; }
        .blog-article pre {
          background: var(--surface-2); color: var(--text); border: 1px solid var(--border);
          padding: 1rem; border-radius: 0.75rem; overflow-x: auto; margin: 1.5rem 0;
        }
        .blog-article pre code { background: transparent; color: inherit; padding: 0; }
        .blog-article a[href^="/en/tools/"], .blog-article a[href^="/tools/"] {
          color: var(--accent); font-weight: 500; text-decoration: underline;
          text-underline-offset: 4px;
        }
        .blog-article a[href^="http"]::after { content: " ↗"; font-size: 0.8em; color: var(--muted); }
        .blog-article .worked-example {
          background: var(--surface-2); border: 1px solid var(--border);
          border-radius: 0.75rem; padding: 1.25rem; margin: 1.5rem 0; color: var(--text);
        }
        .blog-article blockquote, .blog-article .callout {
          border-left: 4px solid var(--accent); padding: 0.5rem 1.25rem;
          margin: 1.5rem 0; color: var(--muted);
        }
        .blog-article figure {
          margin: 2rem 0; border: 1px solid var(--border); border-radius: 0.75rem;
          background: color-mix(in srgb, var(--muted) 6%, transparent); padding: 1rem;
          overflow-x: auto;
        }
        .blog-article figure svg { max-width: 100%; height: auto; display: block; margin: 0 auto; }
        .blog-article svg text, .blog-article svg tspan { fill: var(--text) !important; }
        .blog-article figcaption { margin-top: 0.75rem; font-size: 0.75rem; color: var(--muted); text-align: center; }
        .blog-article table { width: 100%; border-collapse: collapse; margin: 1.5rem 0; font-size: 0.8125rem; }
        .blog-article th, .blog-article td { border: 1px solid var(--border); padding: 0.7rem 0.9rem; text-align: left; }
        .blog-article th { background: var(--surface-2); font-weight: 600; color: var(--text); }
      `}</style>
    </main>
  );
}
