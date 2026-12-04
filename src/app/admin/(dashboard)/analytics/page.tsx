import { Eye, FileText } from "lucide-react";
import { adminMessages } from "@/lib/admin/messages";
import { getPostViews, getPosts } from "@/lib/admin/data";
import { PageHeader, SectionCard, StatCard } from "@/components/admin/ui";
import { LineChart, PieChart } from "@/components/admin/charts";

export const dynamic = "force-dynamic";

export default async function AdminAnalyticsPage() {
  const [posts, dailyViews] = await Promise.all([
    getPosts(),
    getPostViews(),
  ]);
  const t = adminMessages.analytics;

  const viewsByDay = new Map<string, number>();
  for (const row of dailyViews) {
    viewsByDay.set(row.day, (viewsByDay.get(row.day) ?? 0) + row.views);
  }

  const series = [...viewsByDay.entries()]
    .map(([day, value]) => ({ label: day, value }))
    .sort((a, b) => a.label.localeCompare(b.label));

  const viewsByPost = posts
    .map((post) => ({
      label: post.title,
      value: Math.max(
        post.views,
        dailyViews
          .filter((view) => view.post_id === post.id)
          .reduce((sum, view) => sum + view.views, 0),
      ),
    }))
    .filter((item) => item.value > 0)
    .sort((a, b) => b.value - a.value);

  const totalViews = posts.reduce((total, post) => total + post.views, 0);

  return (
    <>
      <PageHeader title={t.title} subtitle={t.subtitle} />

      <div className="mb-6 grid gap-4 sm:grid-cols-2">
        <StatCard
          label={t.totalViews}
          value={totalViews}
          icon={<Eye aria-hidden="true" />}
        />
        <StatCard
          label={t.totalPosts}
          value={posts.length}
          icon={<FileText aria-hidden="true" />}
          className="ap-delay-1"
        />
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <SectionCard
          title={t.viewsOverTime}
          className="ap-rise"
        >
          <LineChart
            data={series}
            emptyLabel={t.viewsOverTimeEmpty}
            valuesLabel={t.chartValuesCaption}
          />
        </SectionCard>

        <SectionCard
          title={t.trafficTitle}
          className="ap-rise ap-delay-1"
        >
          <PieChart data={viewsByPost} emptyLabel={t.trafficEmpty} />
          <p className="ap-hint mt-5">{t.privacyNote}</p>
        </SectionCard>
      </div>
    </>
  );
}
