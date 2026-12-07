"use client";

import { useCallback, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  CopyButton,
  DownloadButton,
  HeroValue,
  Stat,
  ToolBadge,
  ToolPane,
  ToolShell,
  useCopyShortcut,
  usePersistedOptions,
} from "@/components/tools/workspace-ui";
import {
  UNICODE_DEFAULTS,
  inspectUnicode,
  type CharacterInfo,
  type StripOptions,
  type UnicodeCategory,
} from "./unicode-inspector.logic";

const SAMPLE = "Private\u200Bnote\u00A0with\u00ADhidden\u200Fmarks";

const CATEGORY_KEYS: ReadonlyArray<{ key: keyof StripOptions; label: string }> = [
  { key: "zeroWidth", label: "unicode-inspector.stripZeroWidth" },
  { key: "nonBreaking", label: "unicode-inspector.stripNonBreaking" },
  { key: "directional", label: "unicode-inspector.stripDirectional" },
  { key: "control", label: "unicode-inspector.stripControl" },
];

/** Plain-language key for the short tags used in the character map and table. */
const LEGEND: ReadonlyArray<{ tags: string; label: string }> = [
  { tags: "ZWSP · ZWNJ · ZWJ · BOM", label: "zero width" },
  { tags: "NBSP · NNBSP", label: "non breaking spaces" },
  { tags: "LRM · RLM · LRE · RLE · RLO", label: "direction marks" },
  { tags: "SHY · CTRL", label: "control characters" },
];

const SHORT_TAGS: Readonly<Record<number, string>> = {
  0x00ad: "SHY",
  0x00a0: "NBSP",
  0x061c: "ALM",
  0x180e: "MVS",
  0x200b: "ZWSP",
  0x200c: "ZWNJ",
  0x200d: "ZWJ",
  0x200e: "LRM",
  0x200f: "RLM",
  0x202a: "LRE",
  0x202b: "RLE",
  0x202c: "PDF",
  0x202d: "LRO",
  0x202e: "RLO",
  0x202f: "NNBSP",
  0x2060: "WJ",
  0x2061: "FA",
  0x2062: "IT",
  0x2063: "IS",
  0x2064: "IP",
  0x2066: "LRI",
  0x2067: "RLI",
  0x2068: "FSI",
  0x2069: "PDI",
  0xfeff: "BOM",
};

/** Solid indigo with true white text when active; a readable neutral when idle. */
const COPY_BUTTON_CLASS =
  "!border-[var(--accent-fill)] !bg-[var(--accent-fill)] !text-white hover:!border-[var(--accent-fill-hover)] hover:!bg-[var(--accent-fill-hover)] disabled:!border-[var(--border)] disabled:!bg-[var(--surface)] disabled:!text-[var(--muted)] disabled:!opacity-100";

function shortTag(info: CharacterInfo): string {
  return SHORT_TAGS[info.codePoint] ?? (info.category === "control" ? "CTRL" : info.hex);
}

function utf8Hex(character: string): string {
  return Array.from(new TextEncoder().encode(character))
    .map((byte) => byte.toString(16).toUpperCase().padStart(2, "0"))
    .join(" ");
}

/** Borderless empty state: no decorative dashed frame around quiet messages. */
function QuietEmpty({ title, hint }: { title: string; hint: string }) {
  return (
    <div className="flex min-h-[120px] flex-col items-center justify-center gap-1 rounded-[12px] bg-[var(--bg)] p-4 text-center" role="status">
      <span className="text-sm font-semibold text-[var(--text)]">{title}</span>
      <span className="tp-tool-hint">{hint}</span>
    </div>
  );
}

export default function UnicodeInspector() {
  const t = useTranslations("toolUi");
  const tw = useTranslations("tools");
  const [input, setInput] = useState("");
  const { options: strip, update, reset: resetOptions } = usePersistedOptions<StripOptions>(
    "tp-unicode-inspector-options",
    UNICODE_DEFAULTS,
  );

  const inspection = useMemo(
    () => (input ? inspectUnicode(input, strip) : null),
    [input, strip],
  );

  const cleaned = inspection?.cleaned ?? "";
  const flagged = inspection?.flagged ?? 0;
  const cleanedPreview = Array.from(cleaned).slice(0, 64).join("");

  const handleCopy = useCallback(() => {
    if (!cleaned) return;
    void navigator.clipboard.writeText(cleaned).catch(() => undefined);
  }, [cleaned]);
  useCopyShortcut(handleCopy);

  const handleSample = () => {
    setInput(SAMPLE);
    resetOptions();
  };

  const handleClear = () => setInput("");

  const handleStrip = () => {
    if (cleaned) setInput(cleaned);
  };

  const categoryLabels: Record<UnicodeCategory, string> = {
    zeroWidth: tw("unicode-inspector.categoryZeroWidth"),
    nonBreaking: tw("unicode-inspector.categoryNonBreaking"),
    directional: tw("unicode-inspector.categoryDirectional"),
    control: tw("unicode-inspector.categoryControl"),
  };

  return (
    <ToolShell
      slug="unicode-inspector"
      title={tw("unicode-inspector.title")}
      icon="ScanText"
      sampleLabel={tw("unicode-inspector.trySample")}
      resetLabel={t("clear")}
      onSample={handleSample}
      onReset={handleClear}
      ribbonNote={tw("unicode-inspector.privacyRibbon")}
      input={
        <ToolPane id="tp-unicode-input-title" title={tw("unicode-inspector.inputTitle")} hint={tw("unicode-inspector.inputHint")}>
          <div className="-mt-1 flex flex-col gap-2">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="tp-unicode-source" className="text-sm font-medium text-[var(--text)]">
                {tw("unicode-inspector.textLabel")}
              </label>
              <textarea
                id="tp-unicode-source"
                value={input}
                onChange={(event) => setInput(event.target.value)}
                placeholder={tw("unicode-inspector.placeholder")}
                spellCheck={false}
                dir="ltr"
                rows={3}
                className="tp-tool-editor !min-h-[112px]"
              />
            </div>

            <div className="tp-tool-group tp-tool-group--flush !gap-1.5">
              <span className="tp-tool-group-title">{tw("unicode-inspector.stripTitle")}</span>
              <div className="flex flex-wrap gap-2">
                {CATEGORY_KEYS.map((category) => (
                  <Button
                    key={category.key}
                    type="button"
                    size="sm"
                    variant={strip[category.key] ? "default" : "secondary"}
                    aria-pressed={strip[category.key]}
                    onClick={() => update({ [category.key]: !strip[category.key] } as Partial<StripOptions>)}
                  >
                    {tw(category.label)}
                  </Button>
                ))}
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  disabled={flagged === 0}
                  onClick={handleStrip}
                >
                  {tw("unicode-inspector.stripHidden")}
                </Button>
              </div>
            </div>

            <div className="tp-tool-group tp-tool-group--flush !gap-1.5">
              <span className="tp-tool-group-title">Legend</span>
              <div className="flex flex-wrap gap-x-4 gap-y-1">
                {LEGEND.map((item) => (
                  <span key={item.tags} className="text-[11.5px] leading-[1.5] text-[var(--muted)]">
                    <strong className="font-mono font-semibold text-[var(--text)]">{item.tags}</strong> — {item.label}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </ToolPane>
      }
      result={
        <ToolPane
          id="tp-unicode-result-title"
          title={t("results")}
          result
          actions={
            <>
              <CopyButton className={COPY_BUTTON_CLASS} text={cleaned} label={t("copy")} copiedLabel={t("copied")} />
              <DownloadButton
                content={cleaned || null}
                fileName={tw("unicode-inspector.downloadFileName")}
                label={t("download")}
                variant="secondary"
              />
            </>
          }
        >
          {inspection ? (
            <div className="tp-tool-result !gap-2" aria-live="polite">
              <HeroValue
                label={tw("unicode-inspector.cleanLabel")}
                value={cleanedPreview}
                note={`${tw("unicode-inspector.heroLabel")}: ${flagged}`}
              />
              <dl className="tp-tool-stats !mb-0">
                <Stat label={tw("unicode-inspector.statTotal")} value={inspection.total} />
                <Stat label={tw("unicode-inspector.statUnique")} value={inspection.unique} />
                <Stat label={tw("unicode-inspector.statCleaned")} value={Array.from(cleaned).length} />
              </dl>

              <div className="tp-tool-group tp-tool-group--flush !gap-1">
                <span className="tp-tool-group-title">{tw("unicode-inspector.tokenStripTitle")}</span>
                <div className="flex flex-wrap items-center gap-1" dir="ltr">
                  {inspection.characters.map((character) => (
                    character.category ? (
                      <ToolBadge key={`${character.index}-${character.hex}`} tone="warning">
                        {shortTag(character)}
                      </ToolBadge>
                    ) : (
                      <span
                        key={`${character.index}-${character.hex}`}
                        className="inline-flex min-w-[18px] items-center justify-center rounded-[6px] border border-[var(--border)] bg-[var(--bg)] px-1 py-0.5 font-mono text-[11px] text-[var(--text)]"
                      >
                        {character.char}
                      </span>
                    )
                  ))}
                </div>
              </div>

              {inspection.issues.length > 0 ? (
                <div className="tp-tool-group tp-tool-group--flush !gap-1">
                  <span className="tp-tool-group-title">{tw("unicode-inspector.tableTitle")}</span>
                  <div
                    className="flex flex-col overflow-hidden rounded-[10px] border border-[var(--border)]"
                    role="table"
                    aria-label={tw("unicode-inspector.tableTitle")}
                  >
                    <div
                      className="grid grid-cols-[auto_auto_auto_1fr] gap-2 border-b border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--muted)]"
                      role="row"
                    >
                      <span role="columnheader">{tw("unicode-inspector.tableChar")}</span>
                      <span role="columnheader">{tw("unicode-inspector.tableUnicode")}</span>
                      <span role="columnheader">{tw("unicode-inspector.tableUtf8")}</span>
                      <span role="columnheader">{tw("unicode-inspector.tableName")}</span>
                    </div>
                    {inspection.issues.map((issue) => (
                      <div
                        className="grid grid-cols-[auto_auto_auto_1fr] gap-2 px-3 py-2 text-[12px] text-[var(--text)]"
                        role="row"
                        key={`${issue.index}-${issue.hex}`}
                      >
                        <span role="cell" dir="ltr" className="font-mono">{shortTag(issue)}</span>
                        <span role="cell" dir="ltr" className="font-mono">{issue.hex}</span>
                        <span role="cell" dir="ltr" className="font-mono">{utf8Hex(issue.char)}</span>
                        <span role="cell">{issue.name} ({categoryLabels[issue.category as UnicodeCategory]})</span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <QuietEmpty title={tw("unicode-inspector.allClearTitle")} hint={tw("unicode-inspector.allClearHint")} />
              )}

              <div className="tp-tool-group tp-tool-group--flush !gap-1">
                <span className="tp-tool-label !mb-0">{tw("unicode-inspector.cleanLabel")}</span>
                <div
                  className="tp-output-viewer tp-output-viewer--compact"
                  role="region"
                  aria-label={tw("unicode-inspector.cleanLabel")}
                >
                  <code dir="ltr">{cleaned}</code>
                </div>
              </div>
            </div>
          ) : (
            <div aria-live="polite">
              <QuietEmpty title={tw("unicode-inspector.emptyTitle")} hint={tw("unicode-inspector.emptyHint")} />
            </div>
          )}
        </ToolPane>
      }
    />
  );
}
