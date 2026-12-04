import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { localizedAlternates } from "@/lib/seo/alternates";
import { JsonLdScripts } from "@/components/seo/json-ld";
import { getSiteUrl } from "@/lib/site-url";
import { createClient } from "@/lib/supabase/server";
import { getLiveTools, getTool } from "@/lib/tools/registry";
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
  const words = text.trim().split(/\s+/).length;
  return Math.max(1, Math.round(words / 200));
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
  return html.replace(/<h2([^>]*)>/gi, (_match, attrs: string) => `<h2${attrs} id="heading-${index++}">`);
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
        <section className="tp-page-hero">
          <div className="tp-page-hero-grid">
            <div className="tp-page-title">
              <p className="tp-eyebrow">{t("blogEyebrow")}</p>
              <h1>{t("postNotFound")}</h1>
            </div>
          </div>
        </section>
        <div className="tp-card" style={{ maxWidth: 720, padding: 28 }}>
          <p>{t("postNotFoundDescription")}</p>
          <Link href="/blog" className="tp-text-link" style={{ marginTop: 20 }}>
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
  const tool = post.tool_slug ? getTool(post.tool_slug) : null;
  const pageSources: Array<{ title: string; url: string }> =
    Array.isArray(post.sources_json) ? post.sources_json : [];

  // Always show 3-4 related tools from the registry, same category first.
  const liveTools = getLiveTools();
  const sameCategory = liveTools.filter(
    (candidate) => candidate.category === post.category && candidate.slug !== post.tool_slug,
  );
  const others = liveTools.filter(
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

  const faqSchema = faqs.length > 0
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
          { label: post.title },
        ]}
      />

      <article className="mt-8 grid gap-8 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-9">
          <header className="mb-10">
            {post.category ? (
              <span className="tp-pill" data-tone="neutral">
                {CATEGORY_LABELS[post.category] ?? post.category}
              </span>
            ) : null}
            <h1 className="mt-4 font-sans text-3xl font-bold leading-tight tracking-tight text-[var(--text)] sm:text-4xl">
              {post.title}
            </h1>
            <div className="mt-4 flex flex-wrap items-center gap-3 text-xs text-[var(--muted)]">
              <time dateTime={post.published_at ?? undefined}>{published}</time>
              <span className="h-1 w-1 rounded-full bg-[var(--border-strong)]" />
              <span>
                {t("readTime", { minutes: post.reading_time_mins ?? readingTime(post.content) })}
              </span>
              <span className="h-1 w-1 rounded-full bg-[var(--border-strong)]" />
              <span className="font-semibold text-[var(--accent)]">{t("verifiedGuide")}</span>
            </div>
          </header>

          {quickPoints.length > 0 ? (
            <section className="mb-10 rounded-r-[var(--radius-control)] border-l-4 border-[var(--accent)] bg-[var(--accent-wash)] p-5 sm:p-6">
              <h2 className="font-sans text-base font-bold tracking-tight text-[var(--text)]">
                {t("quickAnswer")}
              </h2>
              <ol className="mt-4 flex flex-col gap-3">
                {quickPoints.map((point, index) => (
                  <li key={index} className="flex items-start gap-3">
                    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[var(--accent)] text-[10px] font-bold tabular-nums text-[var(--on-accent)]">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <span className="text-[15px] leading-[1.7] text-[var(--text)]">
                      {point}
                    </span>
                  </li>
                ))}
              </ol>
            </section>
          ) : null}

          {tool && post.tool_slug ? (
            <section className="tp-card mb-10 flex flex-col gap-4 p-6 sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1">
                <h3 className="font-sans text-lg font-semibold tracking-tight text-[var(--text)]">
                  {t("tryLive", { tool: tool.title })}
                </h3>
                <p className="mt-1 text-sm leading-relaxed text-[var(--muted)]">
                  {tool.description}
                </p>
              </div>
              <Link
                href={`/tools/${tool.slug}`}
                className="tp-btn tp-btn-primary shrink-0"
              >
                {t("launchTool")}
              </Link>
            </section>
          ) : null}

          <div
            className="blog-article"
            dangerouslySetInnerHTML={{ __html: contentHtml }}
          />

          <style>{`
            .blog-article { font-family: var(--font-inter), system-ui, sans-serif; color: var(--text); }
            .blog-article h2 {
              font-family: inherit; font-size: 1.5rem; font-weight: 700;
              letter-spacing: -0.025em; color: var(--text);
              margin-top: 2.5rem; margin-bottom: 1rem;
              padding-top: 1.5rem; border-top: 1px solid var(--border);
            }
            .blog-article h3 {
              font-family: inherit; font-size: 1.125rem; font-weight: 600;
              color: var(--text); margin-top: 1.5rem; margin-bottom: 0.625rem;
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
            .blog-article pre {
              background: var(--surface-2); color: var(--text); border: 1px solid var(--border);
              padding: 1rem; border-radius: var(--radius-control);
              overflow-x: auto; margin: 1.5rem 0;
            }
            .blog-article pre code { background: transparent; color: inherit; padding: 0; }
            .blog-article a[href^="/en/tools/"], .blog-article a[href^="/tools/"] {
              color: var(--accent); font-weight: 500; text-decoration: underline;
              text-underline-offset: 4px;
            }
            .blog-article a[href^="/en/tools/"]:hover, .blog-article a[href^="/tools/"]:hover { color: var(--accent-hover); }
            .blog-article a[href^="http"]::after { content: " ↗"; font-size: 0.8em; color: var(--muted); }
            .blog-article blockquote, .blog-article .callout, .blog-article .worked-example {
              background: color-mix(in srgb, var(--accent) 7%, var(--surface));
              border-left: 4px solid var(--accent);
              border-radius: 0 var(--radius-control) var(--radius-control) 0;
              padding: 1.25rem; margin: 1.5rem 0; color: var(--text);
            }
            .blog-article figure { margin: 2rem 0; border: 1px solid var(--border); border-radius: var(--radius-control); padding: 1rem; overflow-x: auto; }
            .blog-article figure svg { max-width: 100%; height: auto; display: block; margin: 0 auto; }
            /* Generated diagrams carry hard-coded light-theme fills; keep their
               labels readable when the site switches to dark. */
            .blog-article svg text, .blog-article svg tspan { fill: var(--text) !important; }
            .blog-article figcaption { margin-top: 0.75rem; font-size: 0.75rem; color: var(--muted); text-align: center; }
            .blog-article table { width: 100%; border-collapse: collapse; margin: 2rem 0; font-size: 0.8125rem; }
            .blog-article th, .blog-article td { border: 1px solid var(--border); padding: 0.75rem 1rem; text-align: left; }
            .blog-article th { background: var(--surface-2); font-weight: 600; color: var(--text); }
          `}</style>

          {faqs.length > 0 ? (
            <section className="mb-10 mt-12">
              <h2 className="mb-6 border-t border-[var(--border)] pt-6 font-sans text-2xl font-bold tracking-tight text-[var(--text)]">
                {t("frequentlyAsked")}
              </h2>
              <div className="flex flex-col gap-2">
                {faqs.map((faq, index) => (
                  <details key={index} className="group rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)]">
                    <summary className="cursor-pointer list-none px-4 py-3 text-sm font-medium text-[var(--text)] hover:text-[var(--accent)]">
                      {faq.question}
                    </summary>
                    <div className="px-4 pb-3 text-sm leading-relaxed text-[var(--muted)]">{faq.answer}</div>
                  </details>
                ))}
              </div>
            </section>
          ) : null}

          {pageSources.length > 0 ? (
            <section className="tp-card mb-10 mt-12 p-6">
              <h2 className="mb-4 font-sans text-2xl font-bold tracking-tight text-[var(--text)]">
                {t("verifiedSources")}
              </h2>
              <ol className="flex flex-col gap-2">
                {pageSources.map((source, index) => (
                  <li key={index} className="text-sm leading-relaxed">
                    <a
                      href={source.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[var(--accent)] underline underline-offset-4 hover:text-[var(--accent-hover)]"
                    >
                      [{index + 1}] {source.title} ↗
                    </a>
                  </li>
                ))}
              </ol>
            </section>
          ) : null}

          {tool && post.tool_slug ? (
            <section className="tp-card mb-2 p-6 text-center sm:p-8">
              <h3 className="mb-3 font-sans text-lg font-semibold tracking-tight text-[var(--text)]">
                {t("readyToTry")}
              </h3>
              <p className="mb-6 text-sm text-[var(--muted)]">
                {t("tryToolDescription", { tool: tool.title })}
              </p>
              <Link
                href={`/tools/${tool.slug}`}
                className="tp-btn tp-btn-primary"
              >
                {t("openTool")}
              </Link>
            </section>
          ) : null}
        </div>

        {/* Narrow sticky column: table of contents, tool, related tools. */}
        <aside className="min-w-0 lg:col-span-3">
          <div className="sticky top-24 flex max-w-[300px] flex-col gap-5 lg:ml-auto">
            {headings.length > 0 ? (
              <div className="tp-card p-5">
                <h2 className="mb-4 font-sans text-xs font-semibold tracking-wider text-[var(--muted)]">
                  {t("onThisPage")}
                </h2>
                <ol className="flex flex-col gap-1">
                  {headings.map((heading, index) => (
                    <li key={index}>
                      <a
                        href={`#heading-${index}`}
                        className="flex gap-2.5 rounded-[var(--radius-sm)] px-2.5 py-2 text-[13px] leading-snug text-[var(--muted)] transition-colors hover:bg-[var(--surface-2)] hover:text-[var(--accent)]"
                      >
                        <span className="shrink-0 font-semibold tabular-nums text-[var(--accent)]">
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
              <div className="tp-card p-5">
                <h2 className="mb-3 font-sans text-lg font-semibold tracking-tight text-[var(--text)]">
                  {t("launchToolTitle", { tool: tool.title })}
                </h2>
                <p className="mb-5 text-sm leading-relaxed text-[var(--muted)]">{tool.description}</p>
                <Link
                  href={`/tools/${tool.slug}`}
                  className="tp-btn tp-btn-primary w-full"
                >
                  {t("openTool")}
                </Link>
              </div>
            ) : null}

            <div className="tp-card p-5">
              <h2 className="mb-4 font-sans text-xs font-semibold tracking-wider text-[var(--muted)]">
                {t("relatedTools")}
              </h2>
              <div className="flex flex-col gap-2.5">
                {relatedTools.map((related, index) => (
                  <Link
                    key={related.slug}
                    href={`/tools/${related.slug}`}
                    className="flex items-center gap-2.5 rounded-[var(--radius-control)] border border-[var(--border)] px-3 py-2.5 transition-colors hover:border-[var(--accent)] hover:bg-[var(--accent-wash)]"
                  >
                    <span className="shrink-0 text-[11px] font-bold tabular-nums text-[var(--accent)]">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-[var(--text)]">
                      {related.title}
                    </span>
                    <span className="shrink-0 text-[11px] font-semibold text-[var(--accent)]">→</span>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </aside>
      </article>
    </main>
  );
}
