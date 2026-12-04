import Link from "next/link";
import { Plus } from "lucide-react";
import { adminMessages } from "@/lib/admin/messages";
import { getPosts } from "@/lib/admin/data";
import { getLiveTools } from "@/lib/tools/registry";
import { PageHeader } from "@/components/admin/ui";
import { BlogManager } from "@/components/admin/blog-manager";
import { PipelineRunButton } from "@/components/admin/pipeline-run-button";

export const dynamic = "force-dynamic";

export default async function AdminBlogPage() {
  const posts = await getPosts();
  const liveTools = getLiveTools();
  const t = adminMessages.blog;

  const published = posts.filter((post) => post.status === "published").length;
  const covered = new Set(
    posts.map((post) => post.tool_slug).filter((slug): slug is string => Boolean(slug)),
  );
  const scored = posts.filter((post) => typeof post.seo_score === "number");
  const averageScore = scored.length
    ? Math.round(scored.reduce((sum, post) => sum + (post.seo_score ?? 0), 0) / scored.length)
    : 0;
  const totalViews = posts.reduce((sum, post) => sum + (post.views || 0), 0);

  return (
    <>
      <PageHeader
        title={t.title}
        subtitle={t.subtitle}
        action={
          <div className="flex items-center gap-3">
            <PipelineRunButton />
            <Link
              href="/admin/tools"
              prefetch
              className="inline-flex items-center gap-2 rounded-lg border border-border px-3.5 py-2 text-sm font-medium text-foreground hover:bg-accent hover:text-accent-foreground"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              {t.add}
            </Link>
          </div>
        }
      />

      <BlogManager
        posts={posts}
        stats={{
          total: posts.length,
          published,
          drafts: posts.length - published,
          covered: covered.size,
          totalTools: liveTools.length,
          averageScore,
          totalViews,
        }}
        copy={{
          ...t,
          title: t.postTitle,
          status: adminMessages.common.status,
          actions: adminMessages.common.actions,
          slug: adminMessages.common.slug,
          save: adminMessages.common.save,
          saving: adminMessages.common.saving,
          cancel: adminMessages.common.cancel,
          delete: adminMessages.common.delete,
          deleteConfirm: adminMessages.common.confirmDelete,
          errorMissing: adminMessages.common.errorMissingFields,
          errorSlug: adminMessages.common.errorSlug,
          errorSave: adminMessages.common.error,
          errorFaq: "FAQ JSON is not valid.",
          saved: adminMessages.common.saved,
        }}
      />
    </>
  );
}