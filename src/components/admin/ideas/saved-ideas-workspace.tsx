"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";

import { adminMessages } from "@/lib/admin/messages";
import type { ToolIdea } from "@/lib/backend-client";
import { SavedIdeaCard } from "@/components/admin/ideas/idea-card";

const t = adminMessages.ideas;
const PAGE_SIZE = 15;

const CATEGORIES = [
  "all",
  "calculator",
  "code",
  "converter",
  "file",
  "image",
  "security",
  "text",
] as const;

const COMPETITIONS = ["all", "low", "medium"] as const;

const STATUSES = [
  { value: "all", label: t.all },
  { value: "new", label: t.newBadge },
  { value: "reviewed", label: t.approved },
  { value: "building", label: t.building },
  { value: "rejected", label: t.dismissed },
] as const;

function label(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

/**
 * Saved Research triage workspace: one compact toolbar, a scannable list and
 * pagination. Filters are client-side only - the ideas themselves still come
 * from /api/admin/ideas.
 */
export function SavedIdeasWorkspace({
  ideas,
  updatingId,
  onAction,
  onRemoveAll,
}: {
  ideas: ToolIdea[];
  updatingId: string | null;
  onAction: (idea: ToolIdea, status: "reviewed" | "building" | "rejected") => void;
  onRemoveAll: (targets: ToolIdea[]) => void;
}) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<string>("all");
  const [competition, setCompetition] = useState<string>("all");
  const [status, setStatus] = useState<string>("all");
  const [page, setPage] = useState(1);

  // Changing a filter always returns to the first page of the new result set.
  function resetPage() {
    setPage(1);
  }

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    const matches = ideas.filter((idea) => {
      const ideaStatus = String(idea.status || "new").trim();
      // Dismissed ideas leave the triage list; the Dismissed filter shows them.
      if (status === "all" && ideaStatus === "rejected") return false;
      if (category !== "all" && idea.category.toLowerCase() !== category) {
        return false;
      }
      const ideaCompetition = String(
        idea.competition || idea.report_details?.competition || "",
      )
        .trim()
        .toLowerCase();
      if (competition !== "all" && ideaCompetition !== competition) {
        return false;
      }
      if (status !== "all" && ideaStatus !== status) {
        return false;
      }
      if (query) {
        const haystack = [
          idea.tool_name,
          idea.short_description,
          idea.why_trending,
          idea.category,
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });

    // Fresh ideas stay on top, newest first within every status group.
    return matches.sort((a, b) => {
      const aNew = String(a.status || "new") === "new" ? 0 : 1;
      const bNew = String(b.status || "new") === "new" ? 0 : 1;
      if (aNew !== bNew) return aNew - bNew;
      return String(b.created_at || "").localeCompare(String(a.created_at || ""));
    });
  }, [ideas, search, category, competition, status]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const start = (currentPage - 1) * PAGE_SIZE;
  const visible = filtered.slice(start, start + PAGE_SIZE);
  const from = filtered.length ? start + 1 : 0;
  const to = Math.min(start + PAGE_SIZE, filtered.length);

  function handleRemoveAll() {
    const targets = visible.filter(
      (idea) => String(idea.status || "new") !== "rejected",
    );
    if (!targets.length) return;
    if (!window.confirm(`${t.removeAllConfirm} (${targets.length})`)) return;
    onRemoveAll(targets);
  }

  return (
    <div className="ap-idea-workspace">
      <div className="ap-idea-toolbar">
        <label className="ap-idea-search">
          <Search aria-hidden="true" />
          <span className="sr-only">{t.searchIdeas}</span>
          <input
            type="search"
            className="ap-input"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              resetPage();
            }}
            placeholder={`${t.searchIdeas} ${ideas.length} ideas...`}
            aria-label={`${t.searchIdeas} ${ideas.length} ideas...`}
          />
        </label>

        <label className="ap-idea-filter">
          <span className="ap-filter-label">{t.categoryFilter}</span>
          <select
            className="ap-select"
            value={category}
            onChange={(event) => {
              setCategory(event.target.value);
              resetPage();
            }}
            aria-label={t.categoryFilter}
          >
            {CATEGORIES.map((value) => (
              <option key={value} value={value}>
                {value === "all" ? t.all : label(value)}
              </option>
            ))}
          </select>
        </label>

        <label className="ap-idea-filter">
          <span className="ap-filter-label">{t.competitionFilter}</span>
          <select
            className="ap-select"
            value={competition}
            onChange={(event) => {
              setCompetition(event.target.value);
              resetPage();
            }}
            aria-label={t.competitionFilter}
          >
            {COMPETITIONS.map((value) => (
              <option key={value} value={value}>
                {value === "all" ? t.all : label(value)}
              </option>
            ))}
          </select>
        </label>

        <label className="ap-idea-filter">
          <span className="ap-filter-label">{t.statusFilter}</span>
          <select
            className="ap-select"
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              resetPage();
            }}
            aria-label={t.statusFilter}
          >
            {STATUSES.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>

        <button
          type="button"
          onClick={handleRemoveAll}
          disabled={!visible.some((idea) => String(idea.status || "new") !== "rejected")}
          className="ap-btn ap-btn--danger text-xs font-medium px-3 py-1.5 ml-auto"
        >
          {t.removeAll}
        </button>
      </div>

      <p className="ap-idea-count" aria-live="polite">
        {t.showing} {from}–{to} {t.of} {filtered.length}
      </p>

      {visible.length ? (
        <div className="grid w-full grid-cols-1 gap-5 px-5 pb-2 md:grid-cols-2 lg:grid-cols-3">
          {visible.map((idea) => (
            <SavedIdeaCard
              key={idea.id}
              idea={idea}
              busy={updatingId === idea.id}
              onAction={onAction}
            />
          ))}
        </div>
      ) : (
        <div className="w-full px-5 py-6">
          <p className="ap-empty">{t.noMatches}</p>
        </div>
      )}

      <div className="ap-idea-pager">
        <button
          type="button"
          className="ap-btn ap-btn--ghost"
          onClick={() => setPage((value) => Math.max(1, value - 1))}
          disabled={currentPage <= 1}
        >
          <ChevronLeft aria-hidden="true" />
          {t.previous}
        </button>
        <span className="ap-idea-page" aria-live="polite">
          {t.page} {currentPage} {t.of} {totalPages}
        </span>
        <button
          type="button"
          className="ap-btn ap-btn--ghost"
          onClick={() => setPage((value) => Math.min(totalPages, value + 1))}
          disabled={currentPage >= totalPages}
        >
          {t.next}
          <ChevronRight aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
