/**
 * Local chat history for the Strategy Agent.
 *
 * The conversation is stored in `localStorage` with the moment it was written,
 * so it survives a refresh and a tab switch. It is dropped automatically once
 * it is older than 24 hours (86,400,000 ms) or when the user starts a new
 * chat.
 *
 * This is only the fast local cache. The durable copy lives in Supabase for
 * 24 hours, keyed by the session id below, so the conversation also survives a
 * refresh on another device.
 */

export const CHAT_STORAGE_KEY = "toolpika.admin.ideas.chat.v1";

/** Where the conversation's session id is kept in this browser. */
export const CHAT_SESSION_KEY = "toolpika.admin.ideas.session.v1";

/** 24 hours in milliseconds. */
export const CHAT_TTL_MS = 86_400_000;

interface StoredChat<T> {
  savedAt: number;
  messages: T[];
}

function storage(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    // Private mode or a blocked storage partition.
    return null;
  }
}

/**
 * Read this browser's conversation session id.
 *
 * The id is random and unguessable, so the backend's 24-hour memory can be
 * addressed safely. A new id is minted the first time it is needed.
 */
export function readChatSessionId(): string {
  const store = storage();
  const fallback = newId();

  if (!store) return fallback;

  let existing = "";
  try {
    existing = store.getItem(CHAT_SESSION_KEY) || "";
  } catch {
    return fallback;
  }
  if (existing) return existing;

  try {
    store.setItem(CHAT_SESSION_KEY, fallback);
  } catch {
    // A blocked storage partition still works for this page view.
  }
  return fallback;
}

/** Forget the session id, so the next conversation starts with fresh context. */
export function clearChatSessionId(): void {
  const store = storage();
  if (!store) return;
  try {
    store.removeItem(CHAT_SESSION_KEY);
  } catch {
    // Ignore - nothing else to do.
  }
}

function newId(): string {
  try {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return crypto.randomUUID();
    }
  } catch {
    // Fall through to the manual id.
  }
  return `s-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

/**
 * Read the stored conversation.
 *
 * Returns an empty array when nothing is stored, when the payload is
 * unreadable or when the conversation has expired.
 */
export function readStoredChat<T>(key: string = CHAT_STORAGE_KEY): T[] {
  const store = storage();
  if (!store) return [];

  let raw: string | null = null;
  try {
    raw = store.getItem(key);
  } catch {
    return [];
  }
  if (!raw) return [];

  let parsed: StoredChat<T> | null = null;
  try {
    parsed = JSON.parse(raw) as StoredChat<T>;
  } catch {
    clearStoredChat(key);
    return [];
  }

  if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.messages)) {
    clearStoredChat(key);
    return [];
  }

  const savedAt = Number(parsed.savedAt) || 0;
  if (!savedAt || Date.now() - savedAt > CHAT_TTL_MS) {
    // Older than 24 hours: start from a clean slate.
    clearStoredChat(key);
    return [];
  }

  return parsed.messages;
}

/** Store the conversation and stamp it with the current time. */
export function writeStoredChat<T>(
  messages: T[],
  key: string = CHAT_STORAGE_KEY,
): void {
  const store = storage();
  if (!store) return;

  try {
    if (!messages.length) {
      store.removeItem(key);
      return;
    }
    const payload: StoredChat<T> = { savedAt: Date.now(), messages };
    store.setItem(key, JSON.stringify(payload));
  } catch {
    // A full or unavailable storage must never break the chat.
  }
}

/** Forget the stored conversation. */
export function clearStoredChat(key: string = CHAT_STORAGE_KEY): void {
  const store = storage();
  if (!store) return;
  try {
    store.removeItem(key);
  } catch {
    // Ignore - nothing else to do.
  }
}
