"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Eraser,
  Send,
  Zap,
} from "lucide-react";

import { adminMessages } from "@/lib/admin/messages";
import {
  deletePosts,
  deleteRequests,
  deleteTools,
} from "@/app/admin/actions";
import {
  deleteIdeas,
  listIdeas,
  mergeIdeas,
  updateIdeaStatus,
  type ToolIdea,
} from "@/lib/admin/ideas-client";
import { classifyUltronIntent, type UltronMode } from "@/lib/admin/ultron-intent";
import {
  clearChatSessionId,
  clearStoredChat,
  readChatSessionId,
  readStoredChat,
  writeStoredChat,
} from "@/lib/admin/chat-storage";
import { IdeaPreviewCard } from "@/components/admin/ideas/idea-card";
import { SavedIdeasWorkspace } from "@/components/admin/ideas/saved-ideas-workspace";
import { DeleteConfirmCard, entityLabel } from "@/components/admin/ideas/delete-confirm-card";
import { Markdown } from "@/components/admin/ideas/markdown";
import {
  BackendError,
  chatWithStrategist,
  type ChatTurn,
  type PendingDeleteAction,
  type ToolIdea as ChatToolIdea,
} from "@/lib/backend-client";

const t = adminMessages.ideas;

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  /** Set while the assistant is still answering. */
  pending?: UltronMode;
  /** Ideas returned by a research run, shown as inline preview cards. */
  ideas?: ChatToolIdea[];
  /** A removal Ultron found, waiting for the admin to allow or deny it. */
  deleteAction?: PendingDeleteAction;
  /** Set once the admin resolved the removal card. */
  deleteOutcome?: "allowed" | "denied";
  /** True when the message reports a failure. */
  failed?: boolean;
}

function newId(): string {
  return `m-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

/** Three bouncing dots, staggered so they ripple instead of pulsing. */
function TypingDots({ small = false }: { small?: boolean }) {
  return (
    <span className={small ? "ap-dots ap-dots--small" : "ap-dots"} aria-hidden="true">
      <span className="ap-dot-typing animate-bounce" style={{ animationDelay: "0ms" }} />
      <span
        className="ap-dot-typing animate-bounce"
        style={{ animationDelay: "120ms" }}
      />
      <span
        className="ap-dot-typing animate-bounce"
        style={{ animationDelay: "240ms" }}
      />
    </span>
  );
}

/** The label shown inside the loading pill for each Ultron mode. */
function pendingLabel(mode: UltronMode): string {
  switch (mode) {
    case "web_research":
      return t.loadingScouting;
    case "site_audit":
      return t.loadingAudit;
    case "competitor_compare":
      return t.loadingCompare;
    default:
      return t.loadingThinking;
  }
}

export default function AdminIdeasPage() {
  const [tab, setTab] = useState<"chat" | "saved">("chat");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [restored, setRestored] = useState(false);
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

  const loadIdeas = useCallback(
    async (options?: { silent?: boolean; merge?: boolean }) => {
      if (!options?.silent) setLoadingIdeas(true);
      try {
        const fetched = await listIdeas();
        if (options?.merge) {
          // Keep ideas returned by a research run even if the database read
          // comes back empty (for example a stale or anon connection).
          setIdeas((previous) =>
            fetched.length ? mergeIdeas(previous, fetched) : previous,
          );
        } else {
          setIdeas(fetched);
        }
      } catch (error) {
        notify({
          tone: "error",
          text: error instanceof Error ? error.message : String(error),
        });
      } finally {
        if (!options?.silent) setLoadingIdeas(false);
      }
    },
    [notify],
  );

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (active) void loadIdeas();
    });
    return () => {
      active = false;
    };
  }, [loadIdeas]);

  // Restore the conversation saved in this browser (24 hour window).
  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (!active) return;
      const stored = readStoredChat<ChatMessage>();
      if (stored.length) {
        setMessages(stored);
      }
      setRestored(true);
    });
    return () => {
      active = false;
    };
  }, []);

  // Keep the conversation in localStorage so a refresh never loses it.
  useEffect(() => {
    if (!restored) return;
    writeStoredChat(messages);
  }, [messages, restored]);

  // Keep the conversation pinned to the newest message.
  useEffect(() => {
    const anchor = messagesEndRef.current;
    if (!anchor) return;
    anchor.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, tab]);

  function handleNewChat() {
    setMessages([]);
    setInput("");
    clearStoredChat();
    // A new conversation starts with a new session, so the backend's
    // 24-hour memory never leaks into it.
    clearChatSessionId();
    inputRef.current?.focus();
  }

  function handleTabChange(next: "chat" | "saved") {
    setTab(next);
    if (next === "saved") {
      void loadIdeas();
    }
  }

  /** The prior turns that are sent to the backend as context. */
  function chatHistory(): ChatTurn[] {
    return messages
      .filter((message) => !message.pending && message.content)
      .map((message) => ({ role: message.role, content: message.content }));
  }

  /** The removal card that is currently open, if there is one. */
  function openDeleteAction(): PendingDeleteAction | undefined {
    for (let index = messages.length - 1; index >= 0; index -= 1) {
      const action = messages[index].deleteAction;
      if (action) return action;
    }
    return undefined;
  }

  async function handleSend(
    event: React.FormEvent<HTMLFormElement> | null,
    overrideText?: string,
  ) {
    if (event) event.preventDefault();
    const text = (overrideText ?? input).trim();
    if (!text || busy) return;

    // The loading state is guessed from the message so the pill is right
    // immediately. The backend re-routes with its LLM intent router and
    // answers with the mode it actually used.
    const pending = classifyUltronIntent(text);
    const history = chatHistory();

    const pendingId = newId();
    setMessages((previous) => [
      ...previous,
      { id: newId(), role: "user", content: text },
      { id: pendingId, role: "assistant", content: "", pending },
    ]);
    setInput("");
    setBusy(true);

    try {
      const result = await chatWithStrategist(
        text,
        undefined,
        history,
        readChatSessionId(),
        openDeleteAction(),
      );
      const approved = result.action === "delete_approved";
      const denied = result.action === "delete_denied";

      setMessages((previous) =>
        previous.map((message) =>
          message.id === pendingId
            ? {
                id: pendingId,
                role: "assistant",
                content: result.reply,
                ideas: result.ideas?.length ? result.ideas : undefined,
                deleteAction:
                  !approved &&
                  !denied &&
                  result.pending_action?.op === "delete" &&
                  result.pending_action.ids.length
                    ? result.pending_action
                    : undefined,
                deleteOutcome: approved
                  ? "allowed"
                  : denied
                    ? "denied"
                    : undefined,
              }
            : message,
        ),
      );

      // A research run saves new ideas: move the counter at once, then
      // reconcile with the database so the Saved Research tab is complete.
      if (result.action === "web_research" || result.action === "run_research") {
        if (result.ideas?.length) {
          setIdeas((previous) => mergeIdeas(previous, result.ideas));
        }
        await loadIdeas({ silent: true, merge: true });
      }

      if (approved && result.pending_action?.op === "delete") {
        await executeDelete(result.pending_action);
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

  /**
   * Resolve the open removal card.
   *
   * Allow runs the removal through the authenticated admin actions; Deny
   * leaves the database untouched. Either way the backend is told what
   * happened, so its 24-hour memory never keeps a stale proposal alive.
   */
  async function resolveDelete(
    messageId: string,
    decision: "allow" | "deny",
  ) {
    if (busy) return;
    const card = messages.find((message) => message.id === messageId)?.deleteAction;
    setBusy(true);

    try {
      const result = await chatWithStrategist(
        decision === "allow" ? "allow" : "no",
        undefined,
        chatHistory(),
        readChatSessionId(),
        card,
      );

      if (decision === "allow") {
        const action =
          result.pending_action?.op === "delete" && result.pending_action.ids.length
            ? result.pending_action
            : card;
        if (action) await executeDelete(action);
      }

      setMessages((previous) =>
        previous.map((message) =>
          message.id === messageId
            ? {
                ...message,
                content: result.reply || message.content,
                deleteAction: undefined,
                deleteOutcome: decision === "allow" ? "allowed" : "denied",
              }
            : message,
        ),
      );
    } catch (error) {
      notify({
        tone: "error",
        text: error instanceof Error ? error.message : String(error),
      });
    } finally {
      setBusy(false);
    }
  }

  // The backend only proposes a removal. Execution happens here, through the
  // authenticated admin actions, so the database and the UI change together.
  async function executeDelete(action: PendingDeleteAction) {
    const ids = action.ids.filter(Boolean);
    if (!ids.length) return;
    try {
      if (action.entity === "idea") {
        // The API removes at most 15 rows per call - one page at a time.
        for (let index = 0; index < ids.length; index += 15) {
          await deleteIdeas(ids.slice(index, index + 15));
        }
        const removed = new Set(ids);
        setIdeas((previous) => previous.filter((idea) => !removed.has(idea.id)));
      } else if (action.entity === "post") {
        await deletePosts(ids);
      } else if (action.entity === "tool") {
        await deleteTools(ids);
      } else if (action.entity === "message") {
        await deleteRequests(ids);
      }
      notify({
        tone: "success",
        text: t.removedRecords
          .replace("{count}", String(ids.length))
          .replace("{entity}", entityLabel(action.entity, ids.length)),
      });
    } catch (error) {
      notify({
        tone: "error",
        text: error instanceof Error ? error.message : String(error),
      });
    }
  }

  async function removeIdeas(targets: ToolIdea[]) {
    const ids = targets.map((idea) => idea.id).filter(Boolean);
    if (!ids.length) return;
    setUpdatingId(ids[0]);
    try {
      // The API removes at most 15 rows per call - one full page at a time.
      for (let index = 0; index < ids.length; index += 15) {
        await deleteIdeas(ids.slice(index, index + 15));
      }
      const removed = new Set(ids);
      setIdeas((previous) => previous.filter((idea) => !removed.has(idea.id)));
      notify({
        tone: "success",
        text:
          ids.length === 1
            ? t.removed
            : t.removedMany.replace("{count}", String(ids.length)),
      });
    } catch (error) {
      notify({
        tone: "error",
        text: error instanceof Error ? error.message : String(error),
      });
    } finally {
      setUpdatingId(null);
    }
  }

  async function handleAction(
    idea: ToolIdea,
    status: "reviewed" | "building" | "rejected",
  ) {
    // Remove really deletes the row, so the tab counter and the AI's context
    // (which reads the same table) both drop it immediately.
    if (status === "rejected") {
      await removeIdeas([idea]);
      return;
    }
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
        <div className="ap-tabs ap-tabs--segmented" role="tablist" aria-label={t.title}>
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
          className="ap-btn ap-btn--ghost ap-clear-chat"
          disabled={busy || messages.length === 0}
        >
          <Eraser aria-hidden="true" />
          {t.clearChat}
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
                  <Zap aria-hidden="true" />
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
                    <span
                      className="ap-msg-avatar"
                      data-busy={message.pending ? "true" : "false"}
                      aria-hidden="true"
                    >
                      <Zap />
                    </span>
                  ) : null}

                  <div className="ap-msg-body">
                    {message.pending ? (
                      <span className="ap-thinking-pill" role="status">
                        <TypingDots />
                        {pendingLabel(message.pending)}
                      </span>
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

                        {message.deleteAction ? (
                          <DeleteConfirmCard
                            action={message.deleteAction}
                            busy={busy}
                            onAllow={() => void resolveDelete(message.id, "allow")}
                            onDeny={() => void resolveDelete(message.id, "deny")}
                          />
                        ) : null}

                        {message.deleteOutcome ? (
                          <p
                            className={`ap-delete-outcome ap-delete-outcome--${message.deleteOutcome}`}
                          >
                            {message.deleteOutcome === "allowed"
                              ? t.removalAllowed
                              : t.removalDenied}
                          </p>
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
                    <TypingDots small />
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
          <p className="ap-hint flex items-center gap-2 px-5 py-4">
            <TypingDots />
            {adminMessages.common.loading}
          </p>
        </div>
      ) : ideas.length === 0 ? (
        <div className="ap-chat-stream">
          <p className="ap-empty">{t.empty}</p>
        </div>
      ) : (
        <div className="ap-chat-stream">
          <SavedIdeasWorkspace
            ideas={ideas}
            updatingId={updatingId}
            onAction={(target, status) => void handleAction(target, status)}
            onRemoveAll={(targets) => void removeIdeas(targets)}
          />
        </div>
      )}
    </div>
  );
}
