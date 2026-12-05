"use client";

import { useState } from "react";
import {
  Check,
  ChevronDown,
  ExternalLink,
  Hammer,
  Lightbulb,
  ListChecks,
  X,
} from "lucide-react";

import { adminMessages } from "@/lib/admin/messages";
import type { IdeaReference, ToolIdea } from "@/lib/backend-client";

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

/**
 * Saved Research card. The header and a two-line summary stay visible so a
 * whole page of ideas can be scanned without opening each one; the drawer holds
 * the evidence, build plan and review actions.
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
  const [open, setOpen] = useState(false);
  const details = idea.report_details ?? {};
  const references = details.references ?? [];
  const plan = details.implementation_plan;
  const competition = String(idea.competition || details.competition || "").trim();
  const demand = String(idea.search_volume || details.search_volume || "").trim();
  const status = String(idea.status || "new").trim();

  const showCompetition = ["low", "medium", "high"].includes(competition.toLowerCase());
  const showDemand = ["high", "medium"].includes(demand.toLowerCase());

  return (
    <article className="ap-card ap-glass ap-idea">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="ap-idea-head"
      >
        <span className="ap-idea-head-row">
          <span className="ap-idea-heading">
            <ChevronDown
              className="ap-idea-chevron"
              data-open={open ? "true" : "false"}
              aria-hidden="true"
            />
            <span className="ap-idea-title">{idea.tool_name}</span>
            <IdeaPill>{idea.category}</IdeaPill>
          </span>

          <span className="ap-idea-badges">
            {showCompetition ? (
              <IdeaPill tone={competitionTone(competition)}>
                {competition.charAt(0).toUpperCase() + competition.slice(1)} {t.competition}
              </IdeaPill>
            ) : null}
            {showDemand ? (
              <IdeaPill tone={demandTone(demand)}>
                {demand.charAt(0).toUpperCase() + demand.slice(1)} {t.demandPrefix}
              </IdeaPill>
            ) : null}
            <IdeaPill tone={statusTone(status)}>{statusLabel(status)}</IdeaPill>
          </span>
        </span>

        <span className="ap-idea-summary text-sm text-slate-600 dark:text-slate-400 mt-1.5 line-clamp-2">
          {idea.short_description}
        </span>
      </button>

      <div className="ap-idea-detail" data-open={open ? "true" : "false"}>
        <div className="ap-idea-detail-inner">
          <div className="ap-idea-content">
            <div>
              <p className="ap-label">{t.whyTrending}</p>
              <p className="ap-idea-copy text-[var(--ap-muted)]">{idea.why_trending}</p>
            </div>

            <div>
              <p className="ap-label">{t.references}</p>
              <References references={references} />
            </div>

            {plan ? (
              <div>
                <p className="ap-label">{t.implementationPlan}</p>
                <dl className="ap-plan">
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
              </div>
            ) : null}

            <div className="ap-form-actions">
              <button
                type="button"
                onClick={() => onAction(idea, "reviewed")}
                disabled={busy || status === "reviewed"}
                className="ap-btn ap-btn--primary"
              >
                <Check aria-hidden="true" />
                {t.approve}
              </button>
              <button
                type="button"
                onClick={() => onAction(idea, "building")}
                disabled={busy || status === "building"}
                className="ap-btn ap-btn--ghost"
              >
                <Hammer aria-hidden="true" />
                {t.markBuilding}
              </button>
              <button
                type="button"
                onClick={() => onAction(idea, "rejected")}
                disabled={busy || status === "rejected"}
                className="ap-btn ap-btn--danger"
              >
                <X aria-hidden="true" />
                {t.dismiss}
              </button>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}
