import { Eye, FileText, Inbox, Wrench } from "lucide-react";
import { adminMessages } from "@/lib/admin/messages";
import {
  getOverviewStats,
  getRecentActivity,
  getTopTools,
} from "@/lib/admin/data";
import {
  EmptyState,
  PageHeader,
  QuickLink,
  SectionCard,
  StatCard,
} from "@/components/admin/ui";
import { BarChart } from "@/components/admin/charts";

export const dynamic = "force-dynamic";

const ACTIVITY_TONE: Record<string, string> = {
  request: "accent",
  post: "success",
  tool: "info",
};

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default async function AdminOverviewPage() {
  const [stats, activity, topTools] = await Promise.all([
    getOverviewStats(),
    getRecentActivity(),
    getTopTools(5),
  ]);

  const t = adminMessages.overview;

  return (
    <>
      <PageHeader title={t.title} subtitle={t.subtitle} />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label={t.stats.tools}
          value={stats.totalTools}
          hint={t.stats.toolsHint}
          icon={<Wrench aria-hidden="true" />}
        />
        <StatCard
          label={t.stats.requests}
          value={stats.pendingRequests}
          hint={t.stats.requestsHint}
          icon={<Inbox aria-hidden="true" />}
          className="ap-delay-1"
        />
        <StatCard
          label={t.stats.posts}
          value={stats.totalPosts}
          hint={t.stats.postsHint}
          icon={<FileText aria-hidden="true" />}
          className="ap-delay-2"
        />
        <StatCard
          label={t.stats.views}
          value={stats.viewsToday}
          hint={t.stats.viewsHint}
          icon={<Eye aria-hidden="true" />}
          className="ap-delay-3"
        />
      </div>

      <div className="grid items-start gap-5 xl:grid-cols-[1.35fr_1fr]">
        <SectionCard
          title={t.activityTitle}
          description={t.activitySubtitle}
          className="ap-rise"
        >
          {activity.length === 0 ? (
            <EmptyState message={t.activityEmpty} />
          ) : (
            <ol className="ap-list">
              {activity.map((item) => {
                const label =
                  item.kind === "request"
                    ? t.activityRequest
                    : item.kind === "post"
                      ? t.activityPost
                      : t.activityTool;

                return (
                  <li key={item.id} className="ap-list-row">
                    <span
                      aria-hidden="true"
                      className="ap-dot"
                      data-tone={ACTIVITY_TONE[item.kind] ?? "info"}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="ap-list-title block">{item.label}</span>
                      <span className="ap-list-meta block">
                        {label}
                        {item.detail ? ` · ${item.detail}` : ""}
                      </span>
                    </span>
                    <time dateTime={item.at} className="ap-list-time">
                      {formatDate(item.at)}
                    </time>
                  </li>
                );
              })}
            </ol>
          )}
        </SectionCard>

        <div className="flex flex-col gap-5">
          <SectionCard
            title={t.topToolsTitle}
            description={t.topToolsSubtitle}
            className="ap-rise ap-delay-1"
          >
            <BarChart
              data={topTools.map((tool) => ({
                label: tool.title,
                value: tool.usage_count,
              }))}
              emptyLabel={t.topToolsEmpty}
            />
          </SectionCard>

          <SectionCard
            title={t.quickLinks}
            description={t.quickLinksSubtitle}
            className="ap-rise ap-delay-2"
          >
            <div className="flex flex-col gap-2">
              <QuickLink href="/admin/requests" label={t.quickReview} />
              <QuickLink href="/admin/tools" label={t.quickNewTool} />
              <QuickLink href="/admin/blog" label={t.quickNewPost} />
            </div>
          </SectionCard>
        </div>
      </div>
    </>
  );
}
