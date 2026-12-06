import { unstable_cache } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  getLiveTools,
  getTool,
  type Tool,
  type ToolCategory,
} from "@/lib/tools/registry";

export const TOOLS_CACHE_TAG = "tools";

const readHiddenToolSlugs = unstable_cache(
  async (): Promise<string[]> => {
    try {
      const supabase = await createAdminClient();
      const [settingsResult, hiddenToolsResult] = await Promise.all([
        supabase
          .from("site_settings")
          .select("value")
          .eq("key", "hidden_tools")
          .maybeSingle(),
        supabase.from("tools").select("slug").eq("status", "hidden"),
      ]);

      // A partial read could incorrectly expose a removed tool, so treat any
      // failed query as an empty hidden set and keep the public site usable.
      if (settingsResult.error || hiddenToolsResult.error) return [];

      const settingSlugs = String(settingsResult.data?.value ?? "")
        .split(",")
        .map((slug) => slug.trim())
        .filter(Boolean);
      const rowSlugs = (hiddenToolsResult.data ?? [])
        .map((row) => String(row.slug ?? "").trim())
        .filter(Boolean);

      return Array.from(new Set([...settingSlugs, ...rowSlugs]));
    } catch {
      return [];
    }
  },
  ["hidden-tool-slugs"],
  {
    revalidate: 3600,
    tags: [TOOLS_CACHE_TAG],
  },
);

export async function getHiddenToolSlugs(): Promise<string[]> {
  try {
    return await readHiddenToolSlugs();
  } catch {
    return [];
  }
}

export async function getVisibleTools(): Promise<Tool[]> {
  const hiddenSlugs = new Set(await getHiddenToolSlugs());
  return getLiveTools().filter((tool) => !hiddenSlugs.has(tool.slug));
}

export async function getVisibleTool(slug: string): Promise<Tool | undefined> {
  const hiddenSlugs = new Set(await getHiddenToolSlugs());
  if (hiddenSlugs.has(slug)) return undefined;

  return getTool(slug);
}

export async function getVisibleToolsByCategory(
  category: ToolCategory,
): Promise<Tool[]> {
  const tools = await getVisibleTools();
  return tools.filter((tool) => tool.category === category);
}

export async function getVisibleNewTools(): Promise<Tool[]> {
  const tools = await getVisibleTools();
  return tools.filter((tool) => tool.isNew);
}
