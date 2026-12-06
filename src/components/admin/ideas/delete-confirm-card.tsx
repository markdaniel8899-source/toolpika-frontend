"use client";

import { ShieldAlert, ShieldCheck, X } from "lucide-react";

import { adminMessages } from "@/lib/admin/messages";
import type { PendingDeleteAction } from "@/lib/backend-client";

const t = adminMessages.ideas;

/** How many records are listed before the rest is folded into a counter. */
const MAX_VISIBLE = 8;

const ENTITY_LABELS: Record<
  PendingDeleteAction["entity"],
  { one: string; many: string }
> = {
  post: { one: t.entityPost, many: t.entityPosts },
  tool: { one: t.entityTool, many: t.entityTools },
  message: { one: t.entityMessage, many: t.entityMessages },
  idea: { one: t.entityIdea, many: t.entityIdeas },
};

/** The singular or plural name of the records a proposal covers. */
export function entityLabel(
  entity: PendingDeleteAction["entity"],
  count: number,
): string {
  const labels = ENTITY_LABELS[entity] ?? ENTITY_LABELS.post;
  return count === 1 ? labels.one : labels.many;
}

/**
 * The single confirmation card for a removal.
 *
 * Ultron only proposes the records; nothing is deleted until the admin
 * presses Allow, and pressing Deny leaves the database untouched.
 */
export function DeleteConfirmCard({
  action,
  busy,
  onAllow,
  onDeny,
}: {
  action: PendingDeleteAction;
  busy: boolean;
  onAllow: () => void;
  onDeny: () => void;
}) {
  const count = action.count || action.ids.length;
  const labels = action.labels.length ? action.labels : action.ids;
  const shown = labels.slice(0, MAX_VISIBLE);
  const hidden = labels.length - shown.length;

  return (
    <div className="ap-delete-card" role="group" aria-label={t.deleteCardTitle.replace("{count}", String(count)).replace("{entity}", entityLabel(action.entity, count))}>
      <div className="ap-delete-card-head">
        <ShieldAlert aria-hidden="true" />
        <span className="ap-delete-card-title">
          {t.deleteCardTitle
            .replace("{count}", String(count))
            .replace("{entity}", entityLabel(action.entity, count))}
        </span>
      </div>

      {shown.length ? (
        <ul className="ap-delete-card-list">
          {shown.map((label, index) => (
            <li key={`${label}-${index}`}>{label}</li>
          ))}
          {hidden > 0 ? (
            <li className="ap-delete-card-more">
              {t.deleteCardMore.replace("{count}", String(hidden))}
            </li>
          ) : null}
        </ul>
      ) : null}

      <div className="ap-delete-card-actions">
        <button
          type="button"
          className="ap-btn ap-btn--danger"
          disabled={busy}
          onClick={onAllow}
        >
          <ShieldCheck aria-hidden="true" />
          {t.allowRemoval}
        </button>
        <button
          type="button"
          className="ap-btn ap-btn--ghost"
          disabled={busy}
          onClick={onDeny}
        >
          <X aria-hidden="true" />
          {t.denyRemoval}
        </button>
      </div>
    </div>
  );
}
