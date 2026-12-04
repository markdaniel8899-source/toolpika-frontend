"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Trash2 } from "lucide-react";
import { deleteRequest, updateRequestStatus } from "@/app/admin/actions";
import type { AdminRequest, InboxStatus } from "@/lib/admin/row-types";
import { DataTable, EmptyState } from "@/components/admin/ui";

export interface RequestsCopy {
  toolName: string;
  userEmail: string;
  date: string;
  status: string;
  statusLabel: string;
  typeLabel: string;
  typeToolRequest: string;
  typeContact: string;
  filterAll: string;
  filterToolRequests: string;
  filterContact: string;
  statusNew: string;
  statusInProgress: string;
  statusResolved: string;
  statusRejected: string;
  empty: string;
  statusNote: string;
  actions: string;
  delete: string;
  confirmDelete: string;
}

type Filter = "all" | "tool_request" | "contact";

const STATUS_OPTIONS: InboxStatus[] = [
  "new",
  "in_progress",
  "resolved",
  "rejected",
];

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function RequestsInbox({
  requests,
  copy,
  className,
}: {
  requests: AdminRequest[];
  copy: RequestsCopy;
  className?: string;
}) {
  const router = useRouter();
  const [filter, setFilter] = useState<Filter>("all");
  const [pending, startTransition] = useTransition();

  const visible =
    filter === "all"
      ? requests
      : requests.filter((request) => request.type === filter);

  const filters: { value: Filter; label: string }[] = [
    { value: "all", label: copy.filterAll },
    { value: "tool_request", label: copy.filterToolRequests },
    { value: "contact", label: copy.filterContact },
  ];

  const statusLabels: Record<InboxStatus, string> = {
    new: copy.statusNew,
    in_progress: copy.statusInProgress,
    resolved: copy.statusResolved,
    rejected: copy.statusRejected,
  };

  const setStatus = (id: string, status: InboxStatus) => {
    startTransition(async () => {
      await updateRequestStatus(id, status);
      router.refresh();
    });
  };

  return (
    <div className={className}>
      <div className="ap-toolbar">
        <div
          role="tablist"
          aria-label={copy.typeLabel}
          className="ap-tabs"
        >
          {filters.map((item) => (
            <button
              key={item.value}
              type="button"
              role="tab"
              aria-selected={filter === item.value}
              onClick={() => setFilter(item.value)}
              className="ap-tab"
            >
              {item.label}
            </button>
          ))}
        </div>
        <p className="ap-hint max-w-md">{copy.statusNote}</p>
      </div>

      {visible.length === 0 ? (
        <EmptyState message={copy.empty} />
      ) : (
        <section className="ap-card ap-glass ap-card--flush">
          <DataTable
            headers={[
              copy.typeLabel,
              copy.toolName,
              copy.userEmail,
              copy.date,
              copy.status,
              copy.actions,
            ]}
          >
            {visible.map((request) => (
              <tr key={request.id} className="align-top">
                <td>
                  <span
                    className="ap-pill"
                    data-tone={request.type === "tool_request" ? "accent" : "info"}
                  >
                    {request.type === "tool_request"
                      ? copy.typeToolRequest
                      : copy.typeContact}
                  </span>
                </td>
                <td className="min-w-[220px]">
                  <span className="ap-table-primary block">
                    {request.tool_name ?? request.name ?? copy.toolName}
                  </span>
                  <span className="ap-table-secondary block max-w-md">
                    {request.description}
                  </span>
                </td>
                <td className="text-[var(--ap-muted)]">{request.email ?? "—"}</td>
                <td className="whitespace-nowrap text-[var(--ap-muted)]">
                  <time dateTime={request.created_at}>
                    {formatDate(request.created_at)}
                  </time>
                </td>
                <td>
                  <label className="sr-only" htmlFor={`status-${request.id}`}>
                    {copy.statusLabel}
                  </label>
                  <span className="relative inline-flex items-center">
                    {request.status === "resolved" ? (
                      <Check className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[var(--ap-success)]" aria-hidden="true" />
                    ) : null}
                    <select
                      id={`status-${request.id}`}
                      value={request.status}
                      disabled={pending}
                      onChange={(event) =>
                        setStatus(request.id, event.target.value as InboxStatus)
                      }
                      className={`ap-select ${request.status === "resolved" ? "pl-9" : ""}`}
                      style={{ width: 152 }}
                      aria-label={`${copy.statusLabel}: ${request.tool_name ?? request.name ?? copy.toolName}`}
                    >
                      {STATUS_OPTIONS.map((option) => (
                        <option key={option} value={option}>
                          {statusLabels[option]}
                        </option>
                      ))}
                    </select>
                  </span>
                </td>
                <td>
                  <div className="ap-table-actions">
                    <form
                      action={async () => {
                        if (window.confirm(copy.confirmDelete)) {
                          await deleteRequest(request.id);
                          router.refresh();
                        }
                      }}
                    >
                      <button
                        type="submit"
                        disabled={pending}
                        className="ap-icon-btn"
                        data-danger="true"
                        aria-label={`${copy.delete}: ${request.tool_name ?? request.name ?? copy.toolName}`}
                      >
                        <Trash2 aria-hidden="true" />
                      </button>
                    </form>
                  </div>
                </td>
              </tr>
            ))}
          </DataTable>
        </section>
      )}
    </div>
  );
}
