import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { routing } from "@/i18n/routing";

export const dynamic = "force-dynamic";

const BLOG_WEBHOOK_SECRET = process.env.BLOG_WEBHOOK_SECRET;

export async function POST(request: Request) {
  // 1) Verify bearer token.
  const authHeader = request.headers.get("authorization") || "";
  const expected = `Bearer ${BLOG_WEBHOOK_SECRET}`;

  if (!BLOG_WEBHOOK_SECRET || authHeader !== expected) {
    return NextResponse.json(
      { ok: false, error: "Unauthorized." },
      { status: 401 },
    );
  }

  let body: { slug?: string };
  try {
    body = (await request.json()) as { slug?: string };
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid request body." },
      { status: 400 },
    );
  }

  const { slug } = body;

  // 2) Revalidate the admin shell, the blog list, then every locale variant.
  revalidatePath("/admin");
  revalidatePath("/admin/blog");
  revalidatePath("/en/blog");
  const revalidated = ["/admin", "/admin/blog", "/en/blog", "/sitemap.xml"];
  for (const locale of routing.locales) {
    const index = `/${locale}/blog`;
    revalidatePath(index);
    revalidated.push(index);
    if (slug) {
      const article = `${index}/${slug}`;
      revalidatePath(article);
      revalidated.push(article);
    }
  }

  return NextResponse.json({ ok: true, revalidated });
}
