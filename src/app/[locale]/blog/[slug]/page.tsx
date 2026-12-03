import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { localizedAlternates } from "@/lib/seo/alternates";
import { JsonLdScripts } from "@/components/seo/json-ld";
import { getSiteUrl } from "@/lib/site-url";
import { createClient } from "@/lib/supabase/server";
import { getLiveTools, getTool } from "@/lib/tools/registry";
import { Link } from "@/i18n/navigation";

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

      <nav className="mb-6 flex items-center gap-1 text-[11px] font-medium text-slate-500">
        <Link href="/">{t("home")}</Link>
        <span>/</span>
        <Link href="/blog">{t("blog")}</Link>
        <span>/</span>
        <span className="text-slate-900">{post.title}</span>
      </nav>

      <article className="lg:grid lg:grid-cols-12 lg:gap-8">
        <div className="lg:col-span-8">
          <header className="mb-10">
            {post.category ? (
              <span className="inline-flex rounded-full bg-slate-100 px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-slate-700">
                {CATEGORY_LABELS[post.category] ?? post.category}
              </span>
            ) : null}
            <h1 className="mb-4 mt-4 font-sans text-3xl font-bold leading-tight tracking-tight text-slate-900 sm:text-4xl">
              {post.title}
            </h1>
            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
              <time dateTime={post.published_at ?? undefined}>{published}</time>
              <span className="h-1 w-1 rounded-full bg-slate-300" />
              <span>{post.reading_time_mins ?? readingTime(post.content)} min read</span>
              <span className="h-1 w-1 rounded-full bg-slate-300" />
              <span className="font-medium text-indigo-600">Verified Tool Guide</span>
            </div>
          </header>

          {post.quick_answer ? (
            <section className="my-6 rounded-r-xl border-l-4 border-indigo-600 bg-indigo-50/60 p-5">
              <span className="inline-flex rounded-full bg-indigo-600 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
                {t("quickAnswer")}
              </span>
              <p className="mt-3 text-base text-slate-700">{post.quick_answer}</p>
            </section>
          ) : null}

          {tool && post.tool_slug ? (
            <section className="mb-10 flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-6 sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1">
                <h3 className="font-sans text-lg font-semibold tracking-tight text-slate-900">
                  Try {tool.title} Live
                </h3>
                <p className="mt-1 text-sm text-slate-600">{tool.description}</p>
              </div>
              <Link
                href={`/tools/${tool.slug}`}
                className="tp-btn-primary shrink-0 px-5 py-2.5 text-sm font-semibold"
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
            .blog-article { font-family: var(--font-sans, Inter, system-ui, sans-serif); color: #334155; }
            .blog-article h2 {
              font-family: inherit; font-size: 1.5rem; font-weight: 700;
              letter-spacing: -0.025em; color: #0f172a;
              margin-top: 2.5rem; margin-bottom: 1rem;
              padding-top: 1.5rem; border-top: 1px solid #f1f5f9;
            }
            .blog-article h3 {
              font-family: inherit; font-size: 1.125rem; font-weight: 600;
              color: #1e293b; margin-top: 1.5rem; margin-bottom: 0.625rem;
            }
            .blog-article p { font-size: 1rem; line-height: 1.75; color: #334155; margin-bottom: 1.25rem; }
            .blog-article ul, .blog-article ol { margin: 0 0 1.25rem 1.25rem; list-style: disc; }
            .blog-article li { margin-bottom: 0.5rem; line-height: 1.7; }
            .blog-article code {
              background: #f1f5f9; color: #4338ca; padding: 0.125rem 0.375rem;
              border-radius: 0.25rem; font-size: 0.875rem;
              font-family: var(--font-mono, ui-monospace, monospace);
            }
            .blog-article pre { background: #0f172a; color: #e2e8f0; padding: 1rem; border-radius: 0.75rem; overflow-x: auto; margin: 1.5rem 0; }
            .blog-article pre code { background: transparent; color: inherit; padding: 0; }
            .blog-article a[href^="/en/tools/"] {
              color: #4f46e5; font-weight: 500; text-decoration: underline;
              text-underline-offset: 4px;
            }
            .blog-article a[href^="/en/tools/"]:hover { color: #4338ca; }
            .blog-article a[href^="http"]::after { content: " ↗"; font-size: 0.8em; color: #64748b; }
            .blog-article blockquote, .blog-article .callout, .blog-article .worked-example {
              background: color-mix(in srgb, #4f46e5 6%, white);
              border-left: 4px solid #4f46e5; border-radius: 0 0.75rem 0.75rem 0;
              padding: 1.25rem; margin: 1.5rem 0; color: #334155;
            }
            .blog-article figure { margin: 2rem 0; border: 1px solid var(--border); border-radius: 0.75rem; padding: 1rem; overflow-x: auto; }
            .blog-article figure svg { max-width: 100%; height: auto; display: block; margin: 0 auto; }
            .blog-article figcaption { margin-top: 0.75rem; font-size: 0.75rem; color: #64748b; text-align: center; }
            .blog-article table { width: 100%; border-collapse: collapse; margin: 2rem 0; font-size: 0.8125rem; }
            .blog-article th, .blog-article td { border: 1px solid var(--border); padding: 0.75rem 1rem; text-align: left; }
            .blog-article th { background: var(--surface-2); font-weight: 600; color: #334155; }
          `}</style>

          {faqs.length > 0 ? (
            <section className="mb-10 mt-12">
              <h2 className="mb-6 mt-10 border-t border-slate-100 pt-6 font-sans text-2xl font-bold tracking-tight text-slate-900">
                {t("frequentlyAsked")}
              </h2>
              <div className="space-y-2">
                {faqs.map((faq, index) => (
                  <details key={index} className="group rounded-xl border border-slate-200 bg-white">
                    <summary className="cursor-pointer list-none px-4 py-3 text-sm font-medium text-slate-900 hover:text-indigo-600">
                      {faq.question}
                    </summary>
                    <div className="px-4 pb-3 text-sm leading-relaxed text-slate-600">{faq.answer}</div>
                  </details>
                ))}
              </div>
            </section>
          ) : null}

          {pageSources.length > 0 ? (
            <section className="mb-10 mt-12 rounded-2xl border border-slate-200 bg-slate-50 p-6">
              <h2 className="mb-4 mt-0 border-0 pt-0 font-sans text-2xl font-bold tracking-tight text-slate-900">
                {t("verifiedSources")}
              </h2>
              <ul className="space-y-2">
                {pageSources.map((source, index) => (
                  <li key={index} className="text-sm leading-relaxed">
                    <a
                      href={source.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-indigo-600 underline underline-offset-4 hover:text-indigo-700"
                    >
                      [{index + 1}] {source.title} ↗
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {tool && post.tool_slug ? (
            <section className="mt-12 rounded-2xl border border-slate-200 bg-white p-6 text-center sm:p-8">
              <h3 className="mb-3 font-sans text-lg font-semibold tracking-tight text-slate-900">
                {t("readyToTry")}
              </h3>
              <p className="mb-6 text-sm text-slate-600">
                {t("tryToolDescription", { tool: tool.title })}
              </p>
              <Link
                href={`/tools/${tool.slug}`}
                className="tp-btn-primary px-6 py-3 text-sm font-semibold"
              >
                {t("openTool")}
              </Link>
            </section>
          ) : null}
        </div>

        {/* One sticky container: no overlapping panels. */}
        <aside className="lg:col-span-4">
          <div className="sticky top-24 flex flex-col gap-6">
            {headings.length > 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                <h3 className="mb-4 font-sans text-xs font-semibold uppercase tracking-wider text-slate-500">
                  {t("onThisPage")}
                </h3>
                <nav className="space-y-1.5">
                  {headings.map((heading, index) => (
                    <a
                      key={index}
                      href={`#heading-${index}`}
                      className="block rounded-lg px-3 py-2 text-sm leading-snug text-slate-600 hover:bg-slate-50 hover:text-indigo-600"
                    >
                      {heading.text}
                    </a>
                  ))}
                </nav>
              </div>
            ) : null}

            {tool ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <h3 className="mb-3 font-sans text-lg font-semibold tracking-tight text-slate-900">
                  Launch {tool.title}
                </h3>
                <p className="mb-5 text-sm leading-relaxed text-slate-600">{tool.description}</p>
                <Link
                  href={`/tools/${tool.slug}`}
                  className="tp-btn-primary w-full px-5 py-3 text-sm font-semibold"
                >
                  {t("openTool")}
                </Link>
              </div>
            ) : null}

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h3 className="mb-4 font-sans text-xs font-semibold uppercase tracking-wider text-slate-500">
                {t("relatedTools")}
              </h3>
              <div className="flex flex-col gap-3">
                {relatedTools.map((related) => (
                  <Link
                    key={related.slug}
                    href={`/tools/${related.slug}`}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 px-3 py-2.5 transition-colors hover:border-indigo-300 hover:bg-indigo-50/40"
                  >
                    <span className="min-w-0 font-sans text-sm font-medium text-slate-900 line-clamp-1">
                      {related.title}
                    </span>
                    <span className="shrink-0 text-xs font-medium text-indigo-600">Open →</span>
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
