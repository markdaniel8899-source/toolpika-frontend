"use client";

import { useEffect, useState } from "react";
import {
  Check,
  ExternalLink,
  Lightbulb,
  ListChecks,
  X,
} from "lucide-react";

import { adminMessages } from "@/lib/admin/messages";
import type {
  IdeaReference,
  ImplementationPlan,
  ToolIdea,
} from "@/lib/backend-client";

const t = adminMessages.ideas;

/** Short, human label for a source URL. */
export function sourceLabel(url: string): string {
  const host = url.replace(/^https?:\/\//i, "").split("/")[0].toLowerCase();
  if (host.includes("reddit")) return "Reddit";
  if (host.includes("quora")) return "Quora";
  if (host.includes("ycombinator")) return "Hacker News";
  if (host.includes("stackoverflow")) return "Stack Overflow";
  if (host.includes("twitter") || host.includes("x.com")) return "X";
  if (host.includes("github")) return "GitHub";
  return host.replace(/^www\./, "") || t.referenceWeb;
}

function competitionTone(value: string): string {
  switch (value.trim().toLowerCase()) {
    case "low":
      return "success";
    case "medium":
      return "warning";
    case "high":
      return "danger";
    default:
      return "neutral";
  }
}

function demandTone(value: string): string {
  switch (value.trim().toLowerCase()) {
    case "high":
      return "accent";
    case "medium":
      return "info";
    case "low":
      return "neutral";
    default:
      return "neutral";
  }
}

function statusTone(value: string): string {
  switch (value.trim().toLowerCase()) {
    case "new":
      return "info";
    case "reviewed":
      return "success";
    case "building":
      return "accent";
    case "rejected":
      return "danger";
    default:
      return "neutral";
  }
}

/** Review status uses plain, scannable words instead of raw database values. */
function statusLabel(value: string): string {
  switch (value.trim().toLowerCase()) {
    case "reviewed":
      return t.approved;
    case "building":
      return t.building;
    case "rejected":
      return t.dismissed;
    default:
      return t.newBadge;
  }
}

/** "Medium" becomes "Med" so the compact metric badge fits one line. */
function shortStat(value: string): string {
  if (value.trim().toLowerCase() === "medium") return "Med";
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export function IdeaPill({
  children,
  tone = "neutral",
}: {
  children: React.ReactNode;
  tone?: string;
}) {
  return (
    <span className="ap-pill" data-tone={tone}>
      {children}
    </span>
  );
}

function References({
  references,
  compact = false,
}: {
  references: IdeaReference[];
  compact?: boolean;
}) {
  if (!references.length) {
    return <p className="ap-hint">{t.noReferences}</p>;
  }

  return (
    <ul className={compact ? "ap-refs ap-refs--compact" : "ap-refs"}>
      {references.map((reference) => (
        <li key={reference.url}>
          <a
            href={reference.url}
            target="_blank"
            rel="noopener noreferrer"
            className="ap-ref"
          >
            <span className="ap-ref-host">{sourceLabel(reference.url)}</span>
            <span className="ap-ref-title">{reference.title}</span>
            <ExternalLink aria-hidden="true" />
          </a>
        </li>
      ))}
    </ul>
  );
}

/**
 * Compact card shown inside the chat reply right after a research run.
 */
export function IdeaPreviewCard({ idea }: { idea: ToolIdea }) {
  const details = idea.report_details ?? {};
  const references = details.references ?? [];
  const plan = details.implementation_plan;
  const competition = idea.competition || details.competition || "N/A";
  const demand = idea.search_volume || details.search_volume || "N/A";

  return (
    <article className="ap-preview">
      <div className="ap-preview-head">
        <Lightbulb aria-hidden="true" />
        <span className="ap-preview-name">{idea.tool_name}</span>
        <IdeaPill tone={competitionTone(competition)}>
          {t.competitionPrefix}: {competition}
        </IdeaPill>
      </div>
      <p className="ap-preview-copy">{idea.short_description}</p>
      <div className="ap-preview-meta">
        <IdeaPill>{idea.category}</IdeaPill>
        <IdeaPill tone={demandTone(demand)}>{t.demandPrefix}: {demand}</IdeaPill>
        <IdeaPill tone="neutral">
          {t.referenceCount}: {references.length}
        </IdeaPill>
      </div>
      {plan ? (
        <p className="ap-preview-plan">
          <ListChecks aria-hidden="true" />
          <span>
            <strong>{t.planTechStack}:</strong> {plan.tech_stack}
          </span>
        </p>
      ) : null}
    </article>
  );
}

/** Full evidence and build plan, opened by the card's Details button. */
function IdeaDetailsModal({
  idea,
  references,
  plan,
  onClose,
}: {
  idea: ToolIdea;
  references: IdeaReference[];
  plan: ImplementationPlan | undefined;
  onClose: () => void;
}) {
  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-slate-950/50 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={idea.tool_name}
        className="relative z-10 max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-border bg-card p-6 shadow-xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-foreground">{idea.tool_name}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{idea.category}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-[var(--ap-hover)] hover:text-foreground"
          >
            <X aria-hidden="true" className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-4 text-sm text-muted-foreground">{idea.short_description}</p>

        <section className="mt-5">
          <h3 className="ap-label">{t.whyTrending}</h3>
          <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
            {idea.why_trending}
          </p>
        </section>

        <section className="mt-5">
          <h3 className="ap-label">{t.references}</h3>
          <div className="mt-2">
            <References references={references} />
          </div>
        </section>

        {plan ? (
          <section className="mt-5">
            <h3 className="ap-label">{t.implementationPlan}</h3>
            <dl className="ap-plan mt-2">
              <div>
                <dt>{t.planTechStack}</dt>
                <dd>{plan.tech_stack}</dd>
              </div>
              <div>
                <dt>{t.planInputs}</dt>
                <dd>{plan.inputs}</dd>
              </div>
              <div>
                <dt>{t.planFeatures}</dt>
                <dd>
                  <ul className="ap-plan-features">
                    {plan.key_features.map((feature, index) => (
                      <li key={`${idea.id}-feature-${index}`}>
                        <Check aria-hidden="true" />
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                </dd>
              </div>
              <div>
                <dt>{t.planKeyword}</dt>
                <dd>{plan.target_keyword}</dd>
              </div>
            </dl>
          </section>
        ) : null}
      </div>
    </div>
  );
}

/**
 * Compact card for the 3-column Saved Research grid. Badges, title and a
 * two-line summary make it scannable; quick actions and Details sit in the
 * bottom bar.
 */
export function SavedIdeaCard({
  idea,
  onAction,
  busy,
}: {
  idea: ToolIdea;
  onAction: (idea: ToolIdea, status: "reviewed" | "building" | "rejected") => void;
  busy?: boolean;
}) {
  const [detailsOpen, setDetailsOpen] = useState(false);
  const details = idea.report_details ?? {};
  const references = details.references ?? [];
  const plan = details.implementation_plan;
  const competition = String(idea.competition || details.competition || "").trim();
  const demand = String(idea.search_volume || details.search_volume || "").trim();
  const status = String(idea.status || "new").trim();

  const metric = [
    competition ? `${shortStat(competition)} ${t.compShort}` : "",
    demand ? `${shortStat(demand)} ${t.demandPrefix}` : "",
  ]
    .filter(Boolean)
    .join(" • ");

  return (
    <article className="flex flex-col justify-between rounded-xl border bg-card p-5 shadow-xs hover:border-indigo-300 transition-all">
      <div>
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="ap-pill" data-tone="neutral">
              {idea.category}
            </span>
            <IdeaPill tone={statusTone(status)}>{statusLabel(status)}</IdeaPill>
          </div>
          {metric ? (
            <span className="ap-pill shrink-0" data-tone="neutral">
              {metric}
            </span>
          ) : null}
        </div>

        <h3 className="text-base font-semibold text-foreground line-clamp-1 mt-3">
          {idea.tool_name}
        </h3>
        <p className="text-sm text-muted-foreground line-clamp-2 mt-1.5">
          {idea.short_description}
        </p>
      </div>

      <div className="mt-4 pt-3 border-t border-border flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setDetailsOpen(true)}
          className="ap-btn ap-btn--ghost text-xs font-medium px-2.5 py-1.5"
        >
          {t.details}
        </button>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onAction(idea, "reviewed")}
            disabled={busy || status === "reviewed"}
            className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium px-3 py-1.5 rounded-lg disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {t.approve}
          </button>
          <button
            type="button"
            onClick={() => onAction(idea, "rejected")}
            disabled={busy || status === "rejected"}
            className="text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-medium px-2.5 py-1.5 rounded-lg disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {t.remove}
          </button>
        </div>
      </div>

      {detailsOpen ? (
        <IdeaDetailsModal
          idea={idea}
          references={references}
          plan={plan}
          onClose={() => setDetailsOpen(false)}
        />
      ) : null}
    </article>
  );
}
