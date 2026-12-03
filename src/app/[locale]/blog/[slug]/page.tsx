import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { localizedAlternates } from "@/lib/seo/alternates";
import { JsonLdScripts } from "@/components/seo/json-ld";
import { getSiteUrl } from "@/lib/site-url";
import { createClient } from "@/lib/supabase/server";
import { getTool } from "@/lib/tools/registry";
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
  const h2Matches = html.matchAll(/<h2[^>]*>(.*?)<\/h2>/gi);
  for (const match of h2Matches) {
    headings.push({ level: 2, text: match[1].replace(/<[^>]+>/g, "").trim() });
  }
  return headings;
}

function readingTime(html: string): number {
  const text = html.replace(/<[^>]+>/g, " ");
  const words = text.trim().split(/\s+/).length;
  return Math.max(1, Math.round(words / 200));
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

export default async function BlogArticlePage({
  params,
}: LocalePageProps) {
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
          <Link href={`/${locale}/blog`} className="tp-text-link" style={{ marginTop: 20 }}>
            {t("backToBlog")}
          </Link>
        </div>
      </main>
    );
  }

  const headings = extractHeadings(post.content);
  const faqs: Array<{ question: string; answer: string }> =
    Array.isArray(post.faq_json) ? post.faq_json : [];
  const tool = post.tool_slug ? getTool(post.tool_slug) : null;
  const pageSources: Array<{ title: string; url: string }> =
    Array.isArray(post.sources_json) ? post.sources_json : [];

  // JSON-LD schemas.
  const articleSchema = {
    "@context": "https://schema.org",
    "@type": "Article",
    "headline": post.seo_title || post.title,
    "description": post.seo_description || post.quick_answer || "",
    "image": post.cover_image_url
      ? [`${getSiteUrl()}${post.cover_image_url}`]
      : undefined,
    "datePublished": post.published_at,
    "dateModified": post.updated_at,
    "author": { "@type": "Organization", "name": "Toolpika" },
    "publisher": {
      "@type": "Organization",
      "name": "Toolpika",
      "logo": { "@type": "ImageObject", "url": `${getSiteUrl()}/logo.png` },
    },
  };

  const faqSchema = faqs.length > 0
    ? {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        "mainEntity": faqs.map((faq) => ({
          "@type": "Question",
          "name": faq.question,
          "acceptedAnswer": { "@type": "Answer", "text": faq.answer },
        })),
      }
    : null;

  return (
    <main className="tp-container" style={{ paddingBottom: 80 }}>
      <JsonLdScripts
        schemas={
          [
            articleSchema as Record<string, unknown>,
            ...(faqSchema ? [faqSchema as Record<string, unknown>] : []),
          ]
        }
      />

      {/* Breadcrumb */}
      <nav className="mb-6 flex items-center gap-1 text-[11px] font-medium text-[var(--muted)]">
        <Link href={`/${locale}`}>{t("home")}</Link>
        <span className="text-[var(--muted)]">/</span>
        <Link href={`/${locale}/blog`}>{t("blog")}</Link>
        <span className="text-[var(--muted)]">/</span>
        <span className="text-[var(--text)]">{post.title}</span>
      </nav>

      <article className="lg:grid lg:grid-cols-12 lg:gap-8">
        {/* Main content (8/12) */}
        <div className="lg:col-span-8">
          {/* Header */}
          <header className="mb-10">
            {post.category && (
              <span className="inline-flex items-center gap-1.5 rounded-[6px] border border-[var(--border)]/50 bg-[var(--surface-2)] px-2.5 py-1 text-[10px] font-semibold text-[var(--muted)] uppercase tracking-[0.1em]">
                {CATEGORY_LABELS[post.category ?? ""] ?? post.category}
              </span>
            )}
            <h1 className="mt-4 font-display text-[32px] font-bold tracking-[-0.04em] leading-[1.15] text-[var(--text)]">
              {post.title}
            </h1>
            <div className="mt-6 flex flex-wrap items-center gap-3 text-[11px] text-[var(--muted)]">
              <time dateTime={post.published_at}>
                {new Date(post.published_at ?? post.created_at).toLocaleDateString(
                  undefined,
                  { month: "long", day: "numeric", year: "numeric" },
                )}
              </time>
              <span className="w-0.5 h-[12px] rounded-full bg-[var(--muted)]" />
              <span>{post.reading_time_mins ?? readingTime(post.content)} min read</span>
              <span className="w-0.5 h-[12px] rounded-full bg-[var(--muted)]" />
              <span className="flex items-center gap-1 text-[var(--accent)] font-medium">
                Verified Tool Guide
              </span>
            </div>
          </header>

          {/* Quick Answer Callout (GEO/AEO) */}
          {post.quick_answer && (
            <section className="mb-10 rounded-[12px] border border-[color-mix(in_srgb,var(--accent)50%,var(--border))] bg-[color-mix(in_srgb,var(--accent)4%,var(--bg))] p-6 sm:p-8">
              <div className="flex items-center gap-3 mb-4">
                <span className="rounded-full bg-[var(--accent)] text-[var(--on-accent)] px-2 py-0.5 text-[10px] font-bold text-[var(--on-accent)] uppercase tracking-[0.1em]">
                  {t("quickAnswer")}
                </span>
              </div>
              <p className="text-[16px] leading-[1.7] text-[var(--text)]">
                {post.quick_answer}
              </p>
            </section>
          )}

          {/* Try Live Tool Banner */}
          {tool && post.tool_slug && (
            <section className="mb-10 rounded-[14px] border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8 flex items-center gap-4 sm:gap-6">
              <div className="flex-shrink-0 w-12 h-12 rounded-[10px] border border-[var(--border)] bg-[var(--surface-2)] flex items-center justify-center">
                <span className="text-[var(--muted)] text-[20px]">🛠</span>
              </div>
              <div className="flex-1">
                <h3 className="font-display text-[16px] font-bold tracking-[-0.02em] text-[var(--text)]">
                  Try {tool.title} Live
                </h3>
                <p className="mt-1 text-[13px] leading-[1.5] text-[var(--muted)]">
                  {tool.description}
                </p>
              </div>
              <a
                href={`/${locale}/tools/${tool.slug}`}
                className="tp-btn-primary px-5 py-2.5 text-[13px] font-semibold"
              >
                {t("launchTool")}
              </a>
            </section>
          )}

          {/* Article Body - wrapped for table/SVG styling */}
          <div
            className="prose prose-lg text-[var(--text)] leading-[1.75] max-w-none blog-article"
            dangerouslySetInnerHTML={{ __html: post.content }}
          />

          <style>{`
            .blog-article figure {
              margin: 32px 0;
              border-radius: 12px;
              border: 1px solid var(--border);
              background: color-mix(in srgb, var(--bg) 95%, transparent);
              padding: 16px;
              overflow-x: auto;
            }
            .blog-article figure svg {
              max-width: 100%;
              height: auto;
              display: block;
              margin: 0 auto;
            }
            .blog-article figure figcaption {
              margin-top: 12px;
              font-size: 12px;
              line-height: 1.5;
              color: var(--muted);
              text-align: center;
            }
            .blog-article table {
              width: 100%;
              border-collapse: collapse;
              border: 1px solid var(--border);
              border-radius: 8px;
              overflow: hidden;
              margin: 32px 0;
              font-size: 13px;
              line-height: 1.5;
              color: var(--text);
            }
            .blog-article th {
              border: 1px solid var(--border);
              background: var(--surface-2);
              padding: 12px 16px;
              font-size: 11px;
              font-weight: 600;
              letter-spacing: 0.1em;
              text-transform: uppercase;
              color: var(--muted);
              text-align: left;
            }
            .blog-article td {
              border: 1px solid var(--border);
              padding: 12px 16px;
              color: var(--text);
            }
            .blog-article tr:nth-child(even) td {
              background: color-mix(in srgb, var(--bg) 70%, transparent);
            }
            .blog-article table caption {
              margin-bottom: 8px;
              font-size: 12px;
              font-weight: 500;
              color: var(--muted);
              text-align: left;
            }
          `}</style>

          {/* FAQ Accordion */}
          {faqs.length > 0 && (
            <section className="mt-12 mb-10">
              <h2 className="font-display text-[20px] font-bold tracking-[-0.03em] mb-6 text-[var(--text)]">
                {t("frequentlyAsked")}
              </h2>
              <div className="space-y-2">
                {faqs.map((faq, index) => (
                  <details
                    key={index}
                    className="group rounded-[10px] border border-[var(--border)] bg-[var(--surface)]"
                  >
                    <summary className="flex items-center justify-between px-4 py-3 cursor-pointer list-none font-medium text-[14px] text-[var(--text)] hover:text-[var(--accent)] transition-colors">
                      {faq.question}
                    </summary>
                    <div className="px-4 pb-3 text-[14px] leading-[1.6] text-[var(--muted)]">
                      {faq.answer}
                    </div>
                  </details>
                ))}
              </div>
            </section>
          )}

          {/* Verified Sources */}
          {pageSources.length > 0 && (
            <section className="mt-12 mb-10 rounded-[14px] border border-[var(--border)] bg-[var(--surface-2)] p-6">
              <h2 className="font-display text-[18px] font-bold tracking-[-0.03em] mb-4 text-[var(--text)]">
                {t("verifiedSources")}
              </h2>
              <ul className="space-y-2">
                {pageSources.map((source, index) => (
                  <li key={index} className="text-[13px] leading-[1.5]">
                    <a
                      href={source.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[var(--accent)] hover:underline transition-colors"
                    >
                      [{index + 1}] {source.title}
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Bottom CTA */}
          {tool && post.tool_slug && (
            <section className="mt-12 rounded-[16px] border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8 text-center">
              <h3 className="font-display text-[20px] font-bold tracking-[-0.03em] mb-3 text-[var(--text)]">
                {t("readyToTry")}
              </h3>
              <p className="mb-6 text-[14px] leading-[1.6] text-[var(--muted)]">
                {t("tryToolDescription", { tool: tool.title })}
              </p>
              <a
                href={`/${locale}/tools/${tool.slug}`}
                className="tp-btn-primary px-6 py-3 text-[14px] font-semibold"
              >
                {t("openTool")}
              </a>
            </section>
          )}
        </div>

        {/* Sticky Sidebar (4/12) */}
        <aside className="lg:col-span-4">
          {/* Table of Contents */}
          {headings.length > 0 && (
            <div className="sticky top-24">
              <div className="rounded-[14px] border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6 shadow-sm">
                <h3 className="font-sans text-[12px] font-semibold uppercase tracking-[0.1em] mb-4 text-[var(--muted)]">
                  {t("onThisPage")}
                </h3>
                <nav className="space-y-1.5">
                  {headings.map((h, index) => (
                    <a
                      key={index}
                      href={`#heading-${index}`}
                      className="block px-3 py-2 rounded-[8px] text-[13px] leading-[1.5] text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--accent)] transition-colors"
                    >
                      {h.text}
                    </a>
                  ))}
                </nav>
              </div>
            </div>
          )}

          {/* Launch Free Tool Card */}
          {tool && post.tool_slug && (
            <div className="mt-8 sticky top-[120px]">
              <div className="rounded-[16px] border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8 shadow-sm">
                <div className="flex items-center gap-3 mb-4">
                  <span className="text-[var(--muted)] text-[20px]">🛠</span>
                  <h3 className="font-display text-[18px] font-bold tracking-[-0.03em] text-[var(--text)]">
                    Launch {tool.title}
                  </h3>
                </div>
                <p className="mb-5 text-[13px] leading-[1.6] text-[var(--muted)]">
                  {tool.description}
                </p>
                <a
                  href={`/${locale}/tools/${tool.slug}`}
                  className="tp-btn-primary w-full px-5 py-3 text-[13px] font-semibold"
                >
                  {t("openTool")}
                </a>
              </div>
            </div>
          )}

          {/* Related Tools */}
          <div className="mt-8 sticky top-[300px]">
            <h3 className="font-sans text-[12px] font-semibold uppercase tracking-[0.1em] mb-4 text-[var(--muted)]">
              {t("relatedTools")}
            </h3>
            <div className="space-y-3">
              {tool ? [] : []} {/* Placeholder for related tools */}
            </div>
          </div>
        </aside>
      </article>
    </main>
  );
}
