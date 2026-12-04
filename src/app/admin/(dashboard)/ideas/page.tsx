"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  LoaderCircle,
  MessageSquarePlus,
  Send,
  Sparkles,
} from "lucide-react";

import { adminMessages } from "@/lib/admin/messages";
import {
  listIdeas,
  updateIdeaStatus,
  type ToolIdea,
} from "@/lib/admin/ideas-client";
import { isResearchRequest } from "@/lib/admin/research-intent";
import { IdeaPreviewCard, SavedIdeaCard } from "@/components/admin/ideas/idea-card";
import { Markdown } from "@/components/admin/ideas/markdown";
import {
  BackendError,
  chatWithStrategist,
  type ChatTurn,
  type ToolIdea as ChatToolIdea,
} from "@/lib/backend-client";

const t = adminMessages.ideas;

type PendingState = "thinking" | "scouting";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  /** Set while the assistant is still answering. */
  pending?: PendingState;
  /** Ideas returned by a research run, shown as inline preview cards. */
  ideas?: ChatToolIdea[];
  /** True when the message reports a failure. */
  failed?: boolean;
}

function newId(): string {
  return `m-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export default function AdminIdeasPage() {
  const [tab, setTab] = useState<"chat" | "saved">("chat");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);

  const [ideas, setIdeas] = useState<ToolIdea[]>([]);
  const [loadingIdeas, setLoadingIdeas] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const streamRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const notify = useCallback(
    (next: { tone: "success" | "error"; text: string }) => {
      setToast(next);
      if (next) window.setTimeout(() => setToast(null), 4000);
    },
    [],
  );

  const loadIdeas = useCallback(async () => {
    setLoadingIdeas(true);
    try {
      setIdeas(await listIdeas());
    } catch (error) {
      notify({
        tone: "error",
        text: error instanceof Error ? error.message : String(error),
      });
    } finally {
      setLoadingIdeas(false);
    }
  }, [notify]);

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (active) void loadIdeas();
    });
    return () => {
      active = false;
    };
  }, [loadIdeas]);

  // Keep the conversation pinned to the newest message.
  useEffect(() => {
    const anchor = messagesEndRef.current;
    if (!anchor) return;
    anchor.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, tab]);

  function handleNewChat() {
    setMessages([]);
    setInput("");
    inputRef.current?.focus();
  }

  function handleTabChange(next: "chat" | "saved") {
    setTab(next);
    if (next === "saved") {
      void loadIdeas();
    }
  }

  async function handleSend(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = input.trim();
    if (!text || busy) return;

    // The loading state is decided before the request is sent: a research
    // prompt scouts the web, everything else is a normal conversation.
    const pending: PendingState = isResearchRequest(text) ? "scouting" : "thinking";
    const history: ChatTurn[] = messages
      .filter((message) => !message.pending && message.content)
      .map((message) => ({ role: message.role, content: message.content }));

    const pendingId = newId();
    setMessages((previous) => [
      ...previous,
      { id: newId(), role: "user", content: text },
      { id: pendingId, role: "assistant", content: "", pending },
    ]);
    setInput("");
    setBusy(true);

    try {
      const result = await chatWithStrategist(text, "chat", history);
      setMessages((previous) =>
        previous.map((message) =>
          message.id === pendingId
            ? {
                id: pendingId,
                role: "assistant",
                content: result.reply,
                ideas: result.ideas?.length ? result.ideas : undefined,
              }
            : message,
        ),
      );

      // A research run saves new ideas, so refresh the list straight away.
      if (result.action === "run_research") {
        await loadIdeas();
      }
    } catch (error) {
      const down = error instanceof BackendError && error.status === 0;
      const text = down
        ? t.backendDown
        : error instanceof Error
          ? error.message
          : String(error);
      setMessages((previous) =>
        previous.map((message) =>
          message.id === pendingId
            ? { id: pendingId, role: "assistant", content: text, failed: true }
            : message,
        ),
      );
      notify({ tone: "error", text });
    } finally {
      setBusy(false);
      inputRef.current?.focus();
    }
  }

  async function handleAction(
    idea: ToolIdea,
    status: "reviewed" | "building" | "rejected",
  ) {
    setUpdatingId(idea.id);
    try {
      const updated = await updateIdeaStatus(idea.id, status);
      setIdeas((previous) =>
        previous.map((item) => (item.id === idea.id ? updated : item)),
      );
      notify({ tone: "success", text: t.actionSaved });
    } catch (error) {
      notify({
        tone: "error",
        text: error instanceof Error ? error.message : String(error),
      });
    } finally {
      setUpdatingId(null);
    }
  }

  return (
    <div className="ap-chat-canvas">
      <header className="ap-chat-topbar">
        <div className="ap-tabs" role="tablist" aria-label={t.title}>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "chat"}
            onClick={() => handleTabChange("chat")}
            className="ap-tab"
          >
            {t.chatTitle}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "saved"}
            onClick={() => handleTabChange("saved")}
            className="ap-tab"
          >
            {t.savedTitle}
            <span className="ap-tab-count">{ideas.length}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={handleNewChat}
          className="ap-icon-btn"
          aria-label={t.newChat}
          title={t.newChat}
          disabled={busy}
        >
          <MessageSquarePlus aria-hidden="true" />
        </button>
      </header>

      {toast ? (
        <div
          role="status"
          className={`ap-alert ap-chat-alert ${toast.tone === "success" ? "ap-alert--success" : "ap-alert--error"}`}
        >
          {toast.text}
        </div>
      ) : null}

      {tab === "chat" ? (
        <>
          <div ref={streamRef} className="ap-chat-stream">
            <div className="ap-chat-inner">
              {messages.length === 0 ? (
                <div className="ap-chat-empty">
                  <Sparkles aria-hidden="true" />
                  <p className="ap-chat-empty-title">{t.chatEmptyTitle}</p>
                  <p className="ap-chat-empty-copy">{t.chatEmptyBody}</p>
                  <ul className="ap-chat-suggestions">
                    {t.suggestions.map((suggestion) => (
                      <li key={suggestion}>
                        <button
                          type="button"
                          onClick={() => {
                            setInput(suggestion);
                            inputRef.current?.focus();
                          }}
                        >
                          {suggestion}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {messages.map((message) => (
                <div
                  key={message.id}
                  className={
                    message.role === "user"
                      ? "ap-msg ap-msg--user"
                      : "ap-msg ap-msg--assistant"
                  }
                >
                  {message.role === "assistant" ? (
                    <span className="ap-msg-avatar" aria-hidden="true">
                      <Sparkles />
                    </span>
                  ) : null}

                  <div className="ap-msg-body">
                    {message.pending ? (
                      <p className="ap-msg-pending" role="status">
                        <LoaderCircle className="animate-spin" aria-hidden="true" />
                        {message.pending === "scouting"
                          ? t.loadingScouting
                          : t.loadingThinking}
                      </p>
                    ) : message.role === "assistant" ? (
                      <>
                        <div className={message.failed ? "ap-msg-error" : undefined}>
                          <Markdown content={message.content} />
                        </div>

                        {message.ideas?.length ? (
                          <div className="ap-previews">
                            {message.ideas.map((idea) => (
                              <IdeaPreviewCard key={idea.id} idea={idea} />
                            ))}
                            <button
                              type="button"
                              onClick={() => handleTabChange("saved")}
                              className="ap-btn ap-btn--ghost ap-previews-link"
                            >
                              {t.viewSaved}
                              <ArrowRight aria-hidden="true" />
                            </button>
                          </div>
                        ) : null}
                      </>
                    ) : (
                      <p className="ap-msg-text">{message.content}</p>
                    )}
                  </div>
                </div>
              ))}

              <div ref={messagesEndRef} aria-hidden="true" />
            </div>
          </div>

          <form onSubmit={handleSend} className="ap-composer">
            <div className="ap-composer-inner">
              <label className="sr-only" htmlFor="idea-prompt">
                {t.chatPlaceholder}
              </label>
              <div className="ap-composer-field">
                <input
                  id="idea-prompt"
                  ref={inputRef}
                  value={input}
                  onChange={(event) => setInput(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && !event.shiftKey) {
                      event.preventDefault();
                      void handleSend(event as unknown as React.FormEvent<HTMLFormElement>);
                    }
                  }}
                  placeholder={t.chatPlaceholder}
                  className="ap-composer-input"
                  disabled={busy}
                  autoComplete="off"
                />
                <button
                  type="submit"
                  className="ap-composer-send"
                  disabled={busy || !input.trim()}
                  aria-label={t.send}
                  title={t.send}
                >
                  {busy ? (
                    <LoaderCircle className="animate-spin" aria-hidden="true" />
                  ) : (
                    <Send aria-hidden="true" />
                  )}
                </button>
              </div>
              <p className="ap-composer-hint">{t.composerHint}</p>
            </div>
          </form>
        </>
      ) : loadingIdeas ? (
        <div className="ap-chat-stream">
          <p className="ap-hint flex items-center gap-2 py-10">
            <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
            {adminMessages.common.loading}
          </p>
        </div>
      ) : ideas.length === 0 ? (
        <div className="ap-chat-stream">
          <p className="ap-empty">{t.empty}</p>
        </div>
      ) : (
        <div className="ap-chat-stream">
          <div className="ap-chat-inner ap-chat-inner--saved">
            {ideas.map((idea) => (
              <SavedIdeaCard
                key={idea.id}
                idea={idea}
                busy={updatingId === idea.id}
                onAction={(target, status) => void handleAction(target, status)}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
