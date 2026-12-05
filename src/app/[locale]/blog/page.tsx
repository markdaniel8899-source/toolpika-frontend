import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { localizedAlternates } from "@/lib/seo/alternates";
import { JsonLdScripts } from "@/components/seo/json-ld";
import { buildWebPageSchemas } from "@/lib/seo/json-ld";
import { getSiteUrl } from "@/lib/site-url";
import { createClient } from "@/lib/supabase/server";
import {
  BlogExplorer,
  type BlogPost,
} from "@/components/blog/blog-explorer";

type LocalePageProps = {
  params: Promise<{ locale: string }>;
};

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

export default async function BlogIndexPage({ params }: LocalePageProps) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "blog" });

  const supabase = await createClient();
  const { data: posts } = await supabase
    .from("posts")
    .select("*")
    .eq("status", "published")
    .order("published_at", { ascending: false });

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
      <BlogExplorer posts={(posts ?? []) as BlogPost[]} locale={locale} />
    </main>
  );
}
