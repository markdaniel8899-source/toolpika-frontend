import { adminMessages } from "@/lib/admin/messages";
import { getCategories, getTools } from "@/lib/admin/data";
import { PageHeader } from "@/components/admin/ui";
import { ToolsManager } from "@/components/admin/tools-manager";

export const dynamic = "force-dynamic";

export default async function AdminToolsPage() {
  const [tools, categories] = await Promise.all([getTools(), getCategories()]);
  const t = adminMessages.tools;
  const common = adminMessages.common;

  return (
    <>
      <PageHeader title={t.title} subtitle={t.subtitle} />

      <ToolsManager
        tools={tools}
        categories={categories.map((category) => ({
          slug: category.slug,
          label: category.label,
        }))}
        copy={{
          ...t,
          name: common.name,
          category: common.category,
          allCategories: common.allCategories,
          filterLabel: common.filter,
          status: common.status,
          actions: common.actions,
          cancel: common.cancel,
          save: common.save,
          saving: common.saving,
          delete: common.delete,
          errorMissing: common.errorMissingFields,
          errorSlug: common.errorSlug,
          errorSave: common.error,
          saved: common.saved,
        }}
      />
    </>
  );
}
