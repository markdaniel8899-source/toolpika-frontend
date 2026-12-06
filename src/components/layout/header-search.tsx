"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Search, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { toolTitleKey, type Tool } from "@/lib/tools/registry";
import { ToolIcon } from "@/components/tools/tool-icon";
import { useRecentlyUsed } from "@/hooks/use-recently-used";

const EMPTY_TOOLS: Tool[] = [];

/** Header search with a browser-local "Recently used" list when input is empty. */
export function HeaderSearch({ tools = EMPTY_TOOLS }: { tools?: Tool[] }) {
  const t = useTranslations("search");
  const tTools = useTranslations("tools");
  const router = useRouter();
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const { recent, clear, isLoaded } = useRecentlyUsed();

  const label = (key: string, fallback: string) =>
    t.has(key) ? t(key) : fallback;

  const results = useMemo(() => {
    const value = query.trim().toLowerCase();
    if (!value) return [];
    return tools
      .filter((tool) =>
        tTools(toolTitleKey(tool)).toLowerCase().includes(value) ||
        tool.slug.includes(value),
      )
      .slice(0, 6);
  }, [query, tools, tTools]);

  const recentTools = useMemo(() => {
    const toolsBySlug = new Map(tools.map((tool) => [tool.slug, tool]));
    return recent
      .map((slug) => toolsBySlug.get(slug))
      .filter((tool): tool is Tool => Boolean(tool));
  }, [recent, tools]);

  useEffect(() => {
    if (!open) return;
    const onDown = (event: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  const go = (slug: string) => {
    setOpen(false);
    setQuery("");
    router.push(`/tools/${slug}`);
  };

  const showRecent = query.trim() === "";

  return (
    <div
      className="tp-header-search"
      ref={rootRef}
      onMouseEnter={() => setOpen(true)}
    >
      <button
        type="button"
        className="tp-header-search-trigger"
        aria-label={label("trigger", "Search")}
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <Search className="tp-icon" aria-hidden="true" />
        <span className="tp-header-search-label">{label("trigger", "Search")}</span>
      </button>

      {open ? (
        <div className="tp-header-search-panel">
          <div className="tp-search">
            <Search className="tp-icon" aria-hidden="true" />
            <input
              ref={inputRef}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && results[0]) go(results[0].slug);
              }}
              placeholder={label("placeholder", "Search")}
              aria-label={label("placeholder", "Search")}
              autoComplete="off"
              spellCheck={false}
            />
            {query ? (
              <button
                type="button"
                className="tp-search-clear"
                aria-label={label("clear", "Clear search")}
                onClick={() => {
                  setQuery("");
                  inputRef.current?.focus();
                }}
              >
                <X className="tp-icon" aria-hidden="true" />
              </button>
            ) : null}
          </div>

          {showRecent ? (
            <div className="tp-header-search-section">
              <div className="tp-header-search-head">
                <p className="tp-header-search-title">{label("recentTitle", "Recently used")}</p>
                {isLoaded && recentTools.length > 0 ? (
                  <button type="button" className="tp-header-search-clear" onClick={clear}>
                    {label("clearRecent", "Clear recently used")}
                  </button>
                ) : null}
              </div>
              {!isLoaded || recentTools.length === 0 ? (
                <p className="tp-header-search-empty">{label("recentEmpty", "Tools you open will appear here.")}</p>
              ) : (
                recentTools.map((tool) => tool && (
                  <Link
                    key={tool.slug}
                    href={`/tools/${tool.slug}`}
                    className="tp-header-search-item"
                    onClick={() => setOpen(false)}
                  >
                    <ToolIcon name={tool.icon} className="tp-icon" aria-hidden="true" />
                    <span>{tTools(toolTitleKey(tool))}</span>
                  </Link>
                ))
              )}
            </div>
          ) : (
            <div className="tp-header-search-section">
              {results.length === 0 ? (
                <p className="tp-header-search-empty">{label("noResults", "No tools match your search.")}</p>
              ) : (
                results.map((tool) => (
                  <button
                    key={tool.slug}
                    type="button"
                    className="tp-header-search-item"
                    onClick={() => go(tool.slug)}
                  >
                    <ToolIcon name={tool.icon} className="tp-icon" aria-hidden="true" />
                    <span>{tTools(toolTitleKey(tool))}</span>
                  </button>
                ))
              )}
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
