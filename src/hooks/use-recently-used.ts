"use client";

import { useCallback, useEffect, useState } from "react";
import { getTool } from "@/lib/tools/registry";

const STORAGE_KEY = "toolpika_recent_tools";
const CHANGE_EVENT = "toolpika:recent-change";
const MAX_ITEMS = 6;

function isLiveSlug(slug: string): boolean {
  return getTool(slug)?.status === "live";
}

function readRecent(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed
          .filter((slug): slug is string => typeof slug === "string" && isLiveSlug(slug))
          .slice(0, MAX_ITEMS)
      : [];
  } catch {
    return [];
  }
}

/** Browser-local list of recently opened live tools, newest first. */
export function useRecentlyUsed() {
  const [recent, setRecent] = useState<string[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);

  /* eslint-disable react-hooks/set-state-in-effect -- localStorage is read after mount so SSR and the first client render match. */
  useEffect(() => {
    setRecent(readRecent());
    setIsLoaded(true);
    const sync = () => setRecent(readRecent());
    window.addEventListener(CHANGE_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(CHANGE_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  const persist = useCallback((next: string[]) => {
    setRecent(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Storage can be blocked; the in-memory list still works this session.
    }
    window.dispatchEvent(new CustomEvent(CHANGE_EVENT));
  }, []);

  const record = useCallback(
    (slug: string) => {
      if (!isLiveSlug(slug)) return;
      const current = readRecent();
      persist([slug, ...current.filter((item) => item !== slug)].slice(0, MAX_ITEMS));
    },
    [persist],
  );

  const clear = useCallback(() => persist([]), [persist]);

  return { recent, record, clear, isLoaded };
}
