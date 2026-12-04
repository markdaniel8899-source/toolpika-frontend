import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { adminMessages } from "@/lib/admin/messages";

/**
 * Shared building blocks for the admin workspace.
 * Visual styling lives in app/admin/admin.css — these components only decide
 * structure and wording.
 */

const STATUS_TONES: Record<string, string> = {
  live: "success",
  published: "success",
  resolved: "success",
  reviewed: "success",
  new: "accent",
  building: "accent",
  in_progress: "warning",
  rejected: "danger",
  draft: "neutral",
  hidden: "neutral",
};

const STATUS_LABELS: Record<string, string> = {
  live: adminMessages.tools.statusLive,
  published: adminMessages.blog.statusPublished,
  new: adminMessages.requests.statusNew,
  in_progress: adminMessages.requests.statusInProgress,
  resolved: adminMessages.requests.statusResolved,
  building: adminMessages.ideas.building,
  rejected: adminMessages.ideas.rejected,
  reviewed: adminMessages.ideas.reviewed,
  draft: adminMessages.blog.statusDraft,
  hidden: adminMessages.tools.statusHidden,
};

export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <header className="ap-page-head ap-rise">
      <div className="min-w-0">
        <h1 className="ap-page-title">{title}</h1>
        {subtitle ? <p className="ap-page-subtitle">{subtitle}</p> : null}
      </div>
      {action ? <div className="ap-page-actions">{action}</div> : null}
    </header>
  );
}

export function StatCard({
  label,
  value,
  hint,
  icon,
  className,
}: {
  label: string;
  value: number | string;
  hint?: string;
  icon?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`ap-stat ap-glass ap-card--hover ap-rise ${className ?? ""}`}>
      <div className="ap-stat-top">
        <span className="ap-stat-label">{label}</span>
        {icon ? <span className="ap-stat-icon">{icon}</span> : null}
      </div>
      <p className="ap-stat-value">{value}</p>
      {hint ? <p className="ap-stat-hint">{hint}</p> : null}
    </div>
  );
}

export function EmptyState({ message }: { message: string }) {
  return <p className="ap-empty">{message}</p>;
}

export function SectionCard({
  title,
  description,
  children,
  className,
  action,
}: {
  title?: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
  action?: React.ReactNode;
}) {
  return (
    <section className={`ap-card ap-glass ${className ?? ""}`}>
      {title || description || action ? (
        <div className="ap-card-head">
          <div className="min-w-0">
            {title ? <h2 className="ap-card-title">{title}</h2> : null}
            {description ? <p className="ap-card-desc">{description}</p> : null}
          </div>
          {action ? <div className="shrink-0">{action}</div> : null}
        </div>
      ) : null}
      {children}
    </section>
  );
}

export function StatusPill({ status }: { status: string }) {
  return (
    <span
      className="ap-pill"
      data-tone={STATUS_TONES[status] ?? "neutral"}
      title={status}
    >
      {STATUS_LABELS[status] ?? status}
    </span>
  );
}

export function DataTable({
  headers,
  children,
}: {
  headers: string[];
  children: React.ReactNode;
}) {
  return (
    <div className="ap-table-wrap">
      <table className="ap-table">
        <thead>
          <tr>
            {headers.map((header) => (
              <th key={header} scope="col">
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

export function QuickLink({
  href,
  label,
}: {
  href: string;
  label: string;
}) {
  return (
    <Link href={href} prefetch className="ap-quick-link">
      <span>{label}</span>
      <ArrowRight aria-hidden="true" />
    </Link>
  );
}
