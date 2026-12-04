"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Copy, LoaderCircle, Send } from "lucide-react";

import { adminMessages } from "@/lib/admin/messages";
import { PageHeader } from "@/components/admin/ui";
import {
  BackendError,
  chatWithStrategist,
  listIdeas,
  updateIdeaStatus,
  type ChatTurn,
  type ToolIdea,
} from "@/lib/backend-client";

const t = adminMessages.ideas;

function statusTone(value: string): string {
  switch (value.toLowerCase()) {
    case "new":
      return "accent";
    case "reviewed":
    case "building":
      return "success";
    case "rejected":
      return "danger";
    default:
      return "neutral";
  }
}

function difficultyTone(value: string): string {
  switch (value.toLowerCase()) {
    case "easy":
      return "success";
    case "hard":
      return "danger";
    default:
      return "warning";
  }
}

function formatDate(value?: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString();
}

export default function AdminIdeasPage() {
  const [activeTab, setActiveTab] = useState<"strategy" | "results">("strategy");

  const [messages, setMessages] = useState<ChatTurn[]>([
    { role: "assistant", content: t.chatEmpty },
  ]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [unreachable, setUnreachable] = useState(false);
  const [toast, setToast] = useState<{ tone: "success" | "error"; text: string } | null>(
    null,
  );
  const chatRef = useRef<HTMLDivElement>(null);

  const [ideas, setIdeas] = useState<ToolIdea[]>([]);
  const [loadingIdeas, setLoadingIdeas] = useState(true);
  const [openId, setOpenId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const notify = useCallback(
    (next: { tone: "success" | "error"; text: string }) => {
      setToast(next);
      if (next) window.setTimeout(() => setToast(null), 4000);
    },
    [],
  );

  const handleError = useCallback(
    (error: unknown) => {
      const down = error instanceof BackendError && error.status === 0;
      setUnreachable(down);
      notify({
        tone: "error",
        text: down
          ? t.backendDown
          : error instanceof Error
            ? error.message
            : String(error),
      });
    },
    [notify],
  );

  const loadIdeas = useCallback(async () => {
    setLoadingIdeas(true);
    try {
      setIdeas(await listIdeas());
      setUnreachable(false);
    } catch (error) {
      handleError(error);
    } finally {
      setLoadingIdeas(false);
    }
  }, [handleError]);

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (active) void loadIdeas();
    });
    return () => {
      active = false;
    };
  }, [loadIdeas]);

  useEffect(() => {
    const element = chatRef.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [messages, busy]);

  async function handleSend(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = input.trim();
    if (!text || busy) return;

    const history = messages;
    setMessages((previous) => [...previous, { role: "user", content: text }]);
    setInput("");
    setBusy(true);

    try {
      const result = await chatWithStrategist(text, "chat", history);
      setMessages((previous) => [
        ...previous,
        { role: "assistant", content: result.reply },
      ]);
      setUnreachable(false);
    } catch (error) {
      setMessages((previous) => [
        ...previous,
        {
          role: "assistant",
          content: error instanceof Error ? error.message : String(error),
        },
      ]);
      handleError(error);
    } finally {
      setBusy(false);
    }
  }

  async function handleCopy(idea: ToolIdea) {
    const text = `${idea.tool_name}\n\n${idea.short_description}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(idea.id);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      notify({ tone: "error", text: "Clipboard is not available." });
    }
  }

  async function handleReviewed(idea: ToolIdea) {
    try {
      const updated = await updateIdeaStatus(idea.id, "reviewed");
      setIdeas((previous) =>
        previous.map((item) => (item.id === idea.id ? updated : item)),
      );
    } catch (error) {
      handleError(error);
    }
  }

  return (
    <>
      <PageHeader title={t.title} subtitle={t.subtitle} />

      {toast ? (
        <div
          role="status"
          className={`ap-alert mb-5 ${toast.tone === "success" ? "ap-alert--success" : "ap-alert--error"}`}
        >
          <Check aria-hidden="true" />
          {toast.text}
        </div>
      ) : null}

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="ap-tabs" role="tablist" aria-label={t.title}>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "strategy"}
            onClick={() => setActiveTab("strategy")}
            className="ap-tab"
          >
            {t.chatTitle}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "results"}
            onClick={() => setActiveTab("results")}
            className="ap-tab"
          >
            {t.reportsTitle}
          </button>
        </div>
        <p className="ap-hint">
          {activeTab === "strategy" ? t.chatSubtitle : t.reportsSubtitle}
        </p>
      </div>

      {activeTab === "strategy" ? (
        <section className="ap-card ap-glass ap-chat">
          <div ref={chatRef} className="ap-chat-log">
            {messages.map((item, index) => (
              <div
                key={`${item.role}-${index}`}
                className={`ap-bubble ${item.role === "user" ? "ap-bubble--user" : ""}`}
              >
                <p className="ap-bubble-who">
                  {item.role === "user" ? t.you : t.assistant}
                </p>
                <p>{item.content}</p>
              </div>
            ))}
            {busy ? (
              <div className="ap-bubble flex items-center gap-2 text-[var(--ap-muted)]">
                <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
                {t.researching}
              </div>
            ) : null}
          </div>

          <form onSubmit={handleSend} className="ap-chat-form">
            <label className="sr-only" htmlFor="idea-prompt">
              {t.chatPlaceholder}
            </label>
            <input
              id="idea-prompt"
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder={t.chatPlaceholder}
              className="ap-input"
              disabled={busy || unreachable}
            />
            <button
              type="submit"
              className="ap-btn ap-btn--primary shrink-0"
              disabled={busy || !input.trim() || unreachable}
            >
              {busy ? (
                <LoaderCircle className="animate-spin" aria-hidden="true" />
              ) : (
                <Send aria-hidden="true" />
              )}
              <span className="hidden sm:inline">{busy ? t.thinking : t.send}</span>
            </button>
          </form>
        </section>
      ) : loadingIdeas ? (
        <p className="ap-hint flex items-center gap-2 py-10">
          <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
          {adminMessages.common.loading}
        </p>
      ) : ideas.length === 0 ? (
        <p className="ap-empty">{t.empty}</p>
      ) : (
        <div className="flex flex-col gap-3">
          {ideas.map((idea) => {
            const open = openId === idea.id;
            const details = idea.report_details ?? {};
            const volume = idea.search_volume || details.search_volume || "—";
            const competition = idea.competition || details.competition || "—";
            const audience = details.target_audience || "—";

            return (
              <article key={idea.id} className="ap-card ap-glass ap-idea">
                <button
                  type="button"
                  onClick={() => setOpenId(open ? null : idea.id)}
                  aria-expanded={open}
                  className="ap-idea-head"
                >
                  <span className="flex min-w-0 flex-wrap items-center gap-2">
                    <ChevronDown
                      className="ap-idea-chevron"
                      data-open={open ? "true" : "false"}
                      aria-hidden="true"
                    />
                    <span className="ap-idea-title">{idea.tool_name}</span>
                    <span className="ap-pill" data-tone={statusTone(idea.status)}>
                      {idea.status === "new" ? t.newBadge : idea.status}
                    </span>
                    {String(volume).toLowerCase() === "high" ? (
                      <span className="ap-pill" data-tone="success">
                        {t.highDemand}
                      </span>
                    ) : null}
                  </span>
                  <span className="ap-pill shrink-0" data-tone={difficultyTone(idea.estimated_difficulty)}>
                    {idea.estimated_difficulty}
                  </span>
                </button>

                <div className="ap-idea-detail" data-open={open ? "true" : "false"}>
                  <div className="ap-idea-detail-inner">
                    <div className="ap-idea-content">
                      <div>
                        <p className="ap-label">{t.purpose}</p>
                        <p className="ap-idea-copy">{idea.short_description}</p>
                      </div>
                      <div>
                        <p className="ap-label">{t.whyTrending}</p>
                        <p className="ap-idea-copy text-[var(--ap-muted)]">
                          {idea.why_trending}
                        </p>
                      </div>
                      <div>
                        <p className="ap-label mb-2">{t.stats}</p>
                        <div className="ap-idea-metrics">
                          <div className="ap-metric">
                            <p className="ap-metric-label">{t.searchVolume}</p>
                            <p className="ap-metric-value">{volume}</p>
                          </div>
                          <div className="ap-metric">
                            <p className="ap-metric-label">{t.competition}</p>
                            <p className="ap-metric-value">{competition}</p>
                          </div>
                          <div className="ap-metric">
                            <p className="ap-metric-label">{t.audience}</p>
                            <p className="ap-metric-value">{audience}</p>
                          </div>
                        </div>
                        <p className="ap-hint mt-2">{formatDate(idea.created_at)}</p>
                      </div>
                      <div className="ap-form-actions">
                        <button
                          type="button"
                          onClick={() => void handleCopy(idea)}
                          className="ap-btn ap-btn--ghost"
                        >
                          {copiedId === idea.id ? (
                            <Check aria-hidden="true" />
                          ) : (
                            <Copy aria-hidden="true" />
                          )}
                          {copiedId === idea.id ? t.copied : t.copyIdea}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleReviewed(idea)}
                          disabled={idea.status === "reviewed"}
                          className="ap-btn ap-btn--primary"
                        >
                          <Check aria-hidden="true" />
                          {t.markReviewed}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </>
  );
}
