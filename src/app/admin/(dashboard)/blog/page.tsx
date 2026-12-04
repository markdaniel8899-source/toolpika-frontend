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
  const common = adminMessages.common;

  const published = posts.filter((post) => post.status === "published").length;
  const covered = new Set(
    posts
      .map((post) => post.tool_slug)
      .filter((slug): slug is string => Boolean(slug)),
  );
  const scored = posts.filter((post) => typeof post.seo_score === "number");
  const averageScore = scored.length
    ? Math.round(
        scored.reduce((sum, post) => sum + (post.seo_score ?? 0), 0) / scored.length,
      )
    : 0;
  const totalViews = posts.reduce((sum, post) => sum + (post.views || 0), 0);

  return (
    <>
      <PageHeader
        title={t.title}
        subtitle={t.subtitle}
        action={<PipelineRunButton copy={adminMessages.pipeline} />}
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
          status: common.status,
          actions: common.actions,
          slug: common.slug,
          viewsLabel: common.views,
          noneOptional: common.noneOptional,
          quickAnswerWords: t.words,
          save: common.save,
          saving: common.saving,
          cancel: common.cancel,
          delete: common.delete,
          deleteConfirm: common.confirmDelete,
          errorMissing: common.errorMissingFields,
          errorSlug: common.errorSlug,
          errorSave: common.error,
          saved: common.saved,
        }}
      />
    </>
  );
}
