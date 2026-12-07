"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  CopyButton,
  DownloadButton,
  HeroValue,
  ToolPane,
  ToolShell,
  selectClassName,
  useCopyFeedback,
  useCopyShortcut,
} from "@/components/tools/workspace-ui";
import {
  buildFancyResult,
  buildStylePage,
  MAX_TEXT_LENGTH,
  STYLE_CATEGORY_COUNT,
  type FancyErrorCode,
} from "./fancy-text-generator.logic";

const ERROR_ID = "tp-fancy-text-error";

const STYLE_LABEL_KEYS: Record<string, string> = {
  boldSerif: "fancy-text-generator.styleBoldSerif",
  italicSerif: "fancy-text-generator.styleItalicSerif",
  boldItalic: "fancy-text-generator.styleBoldItalic",
  script: "fancy-text-generator.styleScript",
  boldScript: "fancy-text-generator.styleBoldScript",
  monospace: "fancy-text-generator.styleMonospace",
  fraktur: "fancy-text-generator.styleFraktur",
  boldFraktur: "fancy-text-generator.styleBoldFraktur",
  doubleStruck: "fancy-text-generator.styleDoubleStruck",
  sansSerif: "fancy-text-generator.styleSansSerif",
  sansSerifBold: "fancy-text-generator.styleSansSerifBold",
  sansSerifItalic: "fancy-text-generator.styleSansSerifItalic",
  sansSerifBoldItalic: "fancy-text-generator.styleSansSerifBoldItalic",
  circled: "fancy-text-generator.styleCircled",
  squared: "fancy-text-generator.styleSquared",
  strikethrough: "fancy-text-generator.styleStrikethrough",
};

/** Solid indigo with true white text when active; a readable neutral when idle. */
const COPY_BUTTON_CLASS =
  "!border-[var(--accent-fill)] !bg-[var(--accent-fill)] !text-white hover:!border-[var(--accent-fill-hover)] hover:!bg-[var(--accent-fill-hover)] disabled:!border-[var(--border)] disabled:!bg-[var(--surface)] disabled:!text-[var(--muted)] disabled:!opacity-100";

/** Borderless empty state: no decorative dashed frame around quiet messages. */
function QuietEmpty({ title, hint }: { title: string; hint: string }) {
  return (
    <div className="flex min-h-[120px] flex-col items-center justify-center gap-1 rounded-[12px] bg-[var(--bg)] p-4 text-center" role="status">
      <span className="text-sm font-semibold text-[var(--text)]">{title}</span>
      <span className="tp-tool-hint">{hint}</span>
    </div>
  );
}

export default function FancyTextGenerator() {
  const t = useTranslations("toolUi");
  const tw = useTranslations("tools");
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [text, setText] = useState("");
  const [offset, setOffset] = useState(0);
  const [query, setQuery] = useState("");
  const [selectedStyle, setSelectedStyle] = useState<{ id: string; name: string; text: string } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const { copied, copy, reset: resetCopy } = useCopyFeedback();

  const result = useMemo(() => buildFancyResult(text), [text]);

  const errorText = (() => {
    const code: FancyErrorCode | undefined = result.error?.code;
    switch (code) {
      case "EMPTY_TEXT":
        return `${tw("fancy-text-generator.errorEmpty")} ${tw("fancy-text-generator.fixEmpty")}`;
      case "TOO_LONG":
        return `${tw("fancy-text-generator.errorTooLong", { max: MAX_TEXT_LENGTH })} ${tw("fancy-text-generator.fixTooLong")}`;
      case "NO_LETTERS":
        return `${tw("fancy-text-generator.errorNoLetters")} ${tw("fancy-text-generator.fixNoLetters")}`;
      default:
        return "";
    }
  })();

  const ready = result.variants.length > 0 && !errorText;
  const pageStyles = useMemo(() => buildStylePage(text, offset, 20), [text, offset]);

  // Filter across the full catalogue when searching; otherwise keep the
  // existing 20-style page so typing stays fast and Regenerate keeps working.
  const allStyles = useMemo(
    () => (query.trim() ? buildStylePage(text, 0, STYLE_CATEGORY_COUNT) : []),
    [query, text],
  );
  const displayStyles = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return pageStyles;
    return allStyles.filter((style) => style.name.toLowerCase().includes(needle)).slice(0, 48);
  }, [allStyles, pageStyles, query]);

  const selectedText = selectedStyle?.text ?? "";
  const selectedLabel = selectedStyle?.name ?? "";
  const heroStyle = selectedStyle ?? (ready ? displayStyles[0] : undefined);

  const reportText = useMemo(
    () => (ready
      ? result.variants
        .map((variant) => `${tw(STYLE_LABEL_KEYS[variant.id])}: ${variant.text}`)
        .join("\n")
      : ""),
    [ready, result.variants, tw],
  );

  const handleVariant = useCallback(async (id: string, name: string, value: string) => {
    const ok = await copy(value);
    if (ok) {
      setSelectedStyle({ id, name, text: value });
      setCopiedId(id);
    }
  }, [copy]);

  const regenerate = () => setOffset((previous) => (previous + 20) % STYLE_CATEGORY_COUNT);

  const handleCopyShortcut = useCallback(() => {
    if (selectedText) void copy(selectedText);
  }, [copy, selectedText]);
  useCopyShortcut(handleCopyShortcut);

  const handleSample = () => {
    setText(tw("fancy-text-generator.sampleText"));
    setSelectedStyle(null);
    setCopiedId(null);
    setQuery("");
    resetCopy();
    inputRef.current?.focus();
  };

  const handleClear = () => {
    setText("");
    setSelectedStyle(null);
    setCopiedId(null);
    setQuery("");
    resetCopy();
    inputRef.current?.focus();
  };

  const handleTextChange = (value: string) => {
    setText(value);
    setSelectedStyle(null);
    setCopiedId(null);
    resetCopy();
  };

  return (
    <ToolShell
      slug="fancy-text-generator"
      title={tw("fancy-text-generator.title")}
      icon="Sparkles"
      sampleLabel={tw("fancy-text-generator.trySample")}
      resetLabel={t("clear")}
      onSample={handleSample}
      onReset={handleClear}
      ribbonNote={tw("fancy-text-generator.privacyRibbon")}
      input={
        <ToolPane id="tp-fancy-text-input-title" title={tw("fancy-text-generator.inputTitle")} hint={tw("fancy-text-generator.inputHint")}>
          <div className="-mt-1 flex flex-col gap-1.5">
            <label htmlFor="tp-fancy-text-input" className="text-sm font-medium text-[var(--text)]">
              {tw("fancy-text-generator.inputLabel")}
            </label>
            <input
              id="tp-fancy-text-input"
              ref={inputRef}
              type="text"
              autoComplete="off"
              className={`${selectClassName} font-mono`}
              value={text}
              placeholder={t("startTyping")}
              aria-invalid={Boolean(errorText) || undefined}
              aria-describedby={errorText ? ERROR_ID : undefined}
              onChange={(event) => handleTextChange(event.target.value)}
              spellCheck={false}
            />
          </div>

          <div className="tp-meta-pill" aria-live="polite">
            <span>{t("characters")}</span>
            <strong dir="ltr">{result.inputCharacters}</strong>
            {ready ? (
              <>
                <span aria-hidden="true">•</span>
                <span>{tw("fancy-text-generator.mappedLabel")}</span>
                <strong dir="ltr">{result.mappedCharacters}</strong>
              </>
            ) : null}
            <span aria-hidden="true">•</span>
            <span>{tw("fancy-text-generator.maxLabel", { max: MAX_TEXT_LENGTH })}</span>
          </div>

          {errorText ? (
            <p id={ERROR_ID} className="tp-tool-notice" data-tone="danger" role="alert" aria-live="polite">
              {errorText}
            </p>
          ) : null}
        </ToolPane>
      }
      result={
        <ToolPane
          id="tp-fancy-text-result-title"
          title={tw("fancy-text-generator.resultTitle")}
          hint={tw("fancy-text-generator.styleCountBadge", { count: displayStyles.length })}
          result
          actions={
            <>
              {!query.trim() ? (
                <Button type="button" variant="secondary" size="sm" onClick={regenerate}>
                  {tw("fancy-text-generator.regenerate")}
                </Button>
              ) : null}
              <CopyButton className={COPY_BUTTON_CLASS} text={selectedText} label={t("copy")} copiedLabel={t("copied")} />
              <DownloadButton
                content={reportText || null}
                fileName={tw("fancy-text-generator.downloadFileName")}
                label={t("download")}
                variant="secondary"
              />
            </>
          }
        >
          {ready ? (
            <div className="tp-tool-result !gap-2" aria-live="polite">
              <HeroValue
                label={selectedLabel ? "Last copied" : tw("fancy-text-generator.resultTitle")}
                value={heroStyle ? heroStyle.text.slice(0, 64) : ""}
                note={heroStyle?.name ?? ""}
              />

              <div className="tp-tool-group tp-tool-group--flush !gap-1.5">
                <label htmlFor="tp-fancy-style-search" className="tp-tool-label !mb-0">Filter styles</label>
                <input
                  id="tp-fancy-style-search"
                  type="search"
                  className={selectClassName}
                  value={query}
                  placeholder="Search bold, script, circled…"
                  autoComplete="off"
                  onChange={(event) => setQuery(event.target.value)}
                />
              </div>

              {displayStyles.length > 0 ? (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {displayStyles.map((variant) => {
                    const label = variant.name;
                    const isCopied = copiedId === variant.id && copied;
                    return (
                      <div
                        key={variant.id}
                        className="flex min-w-0 flex-col gap-2 rounded-[10px] border border-[var(--border)] bg-[var(--bg)] p-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="tp-tool-label">{label}</span>
                          <Button
                            type="button"
                            size="sm"
                            variant={isCopied ? "default" : "secondary"}
                            aria-label={`${t("copy")} ${label}`}
                            onClick={() => void handleVariant(variant.id, variant.name, variant.text)}
                          >
                            {isCopied ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : null}
                            {isCopied ? t("copied") : t("copy")}
                          </Button>
                        </div>
                        <output dir="ltr" className="block min-w-0 break-words font-mono text-sm leading-relaxed text-[var(--text)]">
                          {variant.text}
                        </output>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="tp-tool-hint" role="status">No styles match that filter.</p>
              )}
            </div>
          ) : (
            <div aria-live="polite">
              <QuietEmpty
                title={tw("fancy-text-generator.emptyTitle")}
                hint={errorText
                  ? tw("fancy-text-generator.gridErrorHint")
                  : tw("fancy-text-generator.gridEmptyHint")}
              />
            </div>
          )}
        </ToolPane>
      }
    />
  );
}
