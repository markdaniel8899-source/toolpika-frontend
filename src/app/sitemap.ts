import type { MetadataRoute } from "next";
import { routing } from "@/i18n/routing";
import { getSiteUrl } from "@/lib/site-url";
import { categories } from "@/lib/tools/registry";
import { getVisibleTools } from "@/lib/tools/visibility";
import { createClient } from "@/lib/supabase/server";

const SITE_URL = getSiteUrl();

interface BlogPost {
  slug: string;
  updated_at: string;
}

/**
 * One sitemap with every locale path. Each entry carries hreflang alternates
 * for all 10 locales plus x-default. Published blog posts are appended per
 * locale so search engines discover every article URL.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const locales = routing.locales;
  const tools = await getVisibleTools();
  const indexableCategories = categories.filter(
    (category) =>
      tools.filter((tool) => tool.category === category.slug).length >= 3,
  );

  // Fetch published blog posts from Supabase (gracefully degraded if unavailable).
  let blogPosts: BlogPost[] = [];
  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from("posts")
      .select("slug, updated_at")
      .eq("status", "published");
    blogPosts = (data ?? []) as BlogPost[];
  } catch {
    // Supabase not configured at build time - skip blog posts.
    blogPosts = [];
  }

  const entries: MetadataRoute.Sitemap = [];

  for (const locale of locales) {
    const paths = [
      "",
      "/all-tools",
      "/popular",
      "/new",
      "/categories",
      "/request",
      "/about",
      "/privacy",
      "/terms",
      "/disclaimer",
      "/cookie-policy",
      "/contact",
      ...indexableCategories.map(
        (category) => `/category/${category.slug}`,
      ),
      ...tools.map((tool) => `/tools/${tool.slug}`),
      // Blog index and individual posts.
      "/blog",
      ...blogPosts.map((post) => `/blog/${post.slug}`),
    ];

    for (const path of paths) {
      const postSlug = path.startsWith("/blog/") ? path.slice("/blog/".length) : null;
      const postDate = postSlug
        ? blogPosts.find((post) => post.slug === postSlug)?.updated_at
        : null;
      const modified = postDate ? new Date(postDate) : new Date();
      entries.push({
        url: `${SITE_URL}/${locale}${path}`,
        lastModified: Number.isNaN(modified.getTime()) ? new Date() : modified,
        changeFrequency: path === "" ? "daily" : "weekly",
        priority: path === "" ? 1 : path.startsWith("/tools/") ? 0.8 : path === "/blog" ? 0.7 : 0.6,
        alternates: {
          languages: {
            ...Object.fromEntries(
              locales.map((alt) => [
                alt,
                `${SITE_URL}/${alt}${path}`,
              ])
            ),
            "x-default": `${SITE_URL}/${routing.defaultLocale}${path}`,
          },
        },
      });
    }
  }

  return entries;
}
