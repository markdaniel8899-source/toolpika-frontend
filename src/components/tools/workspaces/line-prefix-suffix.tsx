"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import {
  CheckboxRow,
  CopyButton,
  DownloadButton,
  HeroValue,
  NumberStepper,
  Stat,
  ToolPane,
  ToolShell,
  selectClassName,
  useCopyShortcut,
  usePersistedOptions,
} from "@/components/tools/workspace-ui";
import {
  decorateLines,
  DEFAULT_LINE_OPTIONS,
  type LineErrorCode,
  type LineOptions,
} from "./line-prefix-suffix.logic";

const ERROR_ID = "tp-line-prefix-suffix-error";
const QUICK_STARTS = [1, 10, 100] as const;

type PersistedOptions = Pick<LineOptions, "numberLines" | "skipEmpty" | "trim" | "startAt">;

/** Indigo copy action with white text, overriding the shared secondary button. */
const COPY_BUTTON_CLASS =
  "!border-[var(--accent-fill)] !bg-[var(--accent-fill)] !text-white hover:!border-[var(--accent-fill-hover)] hover:!bg-[var(--accent-fill-hover)]";

/** Borderless empty state: no decorative dashed frame around quiet messages. */
function QuietEmpty({ title, hint }: { title: string; hint: string }) {
  return (
    <div className="flex min-h-[120px] flex-col items-center justify-center gap-1 rounded-[12px] bg-[var(--bg)] p-4 text-center" role="status">
      <span className="text-sm font-semibold text-[var(--text)]">{title}</span>
      <span className="tp-tool-hint">{hint}</span>
    </div>
  );
}

export default function LinePrefixSuffix() {
  const t = useTranslations("toolUi");
  const tw = useTranslations("tools");
  const locale = useLocale();
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  const [text, setText] = useState("");
  const [prefix, setPrefix] = useState("");
  const [suffix, setSuffix] = useState("");
  const { options, update, reset: resetOptions } = usePersistedOptions<PersistedOptions>(
    "toolpika:line-prefix-suffix",
    {
      numberLines: DEFAULT_LINE_OPTIONS.numberLines,
      skipEmpty: DEFAULT_LINE_OPTIONS.skipEmpty,
      trim: DEFAULT_LINE_OPTIONS.trim,
      startAt: DEFAULT_LINE_OPTIONS.startAt,
    },
  );

  const result = useMemo(
    () => decorateLines(text, {
      prefix,
      suffix,
      wrapper: "",
      numberLines: options.numberLines,
      skipEmpty: options.skipEmpty,
      trim: options.trim,
      startAt: options.startAt,
    }),
    [text, prefix, suffix, options],
  );

  const errorText = (() => {
    const code: LineErrorCode | undefined = result.error?.code;
    switch (code) {
      case "EMPTY_TEXT":
        return `${tw("line-prefix-suffix.errorEmpty")} ${tw("line-prefix-suffix.fixEmpty")}`;
      case "NOTHING_TO_ADD":
        return `${tw("line-prefix-suffix.errorNothing")} ${tw("line-prefix-suffix.fixNothing")}`;
      case "INVALID_START":
        return `${tw("line-prefix-suffix.errorStart")} ${tw("line-prefix-suffix.fixStart")}`;
      default:
        return "";
    }
  })();

  const describedBy = errorText ? ERROR_ID : undefined;
  const ready = result.outputLines > 0 && !errorText;
  const nf = useMemo(
    () => new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }),
    [locale],
  );
  const outputPreview = result.output.split("\n")[0]?.slice(0, 64) ?? "";

  const handleCopyShortcut = useCallback(() => {
    if (result.output && !result.error) void navigator.clipboard.writeText(result.output).catch(() => {});
  }, [result.error, result.output]);
  useCopyShortcut(handleCopyShortcut);

  const handleSample = () => {
    setText(tw("line-prefix-suffix.sampleText"));
    setPrefix(tw("line-prefix-suffix.samplePrefix"));
    setSuffix("");
    update({ numberLines: false, skipEmpty: true, trim: false, startAt: 1 });
    inputRef.current?.focus();
  };

  const handleClear = () => {
    setText("");
    setPrefix("");
    setSuffix("");
    resetOptions();
    inputRef.current?.focus();
  };

  return (
    <ToolShell
      slug="line-prefix-suffix"
      title={tw("line-prefix-suffix.title")}
      icon="ListOrdered"
      sampleLabel={tw("line-prefix-suffix.trySample")}
      resetLabel={t("clear")}
      onSample={handleSample}
      onReset={handleClear}
      ribbonNote={tw("line-prefix-suffix.privacyRibbon")}
      input={
        <ToolPane id="tp-line-input-title" title={tw("line-prefix-suffix.inputTitle")} hint={tw("line-prefix-suffix.inputHint")}>
          <div className="-mt-1 flex flex-col gap-2">
            <label htmlFor="tp-line-text" className="text-sm font-medium text-[var(--text)]">
              {tw("line-prefix-suffix.textLabel")}
            </label>
            <textarea
              id="tp-line-text"
              ref={inputRef}
              className="tp-tool-editor !min-h-[150px]"
              value={text}
              rows={8}
              placeholder={t("startTyping")}
              aria-describedby={describedBy}
              onChange={(event) => setText(event.target.value)}
              spellCheck={false}
            />
          </div>
          <div className="tp-meta-pill" aria-live="polite">
            <span>{t("lines")}</span>
            <strong dir="ltr">{nf.format(result.inputLines)}</strong>
          </div>
          {errorText ? (
            <p id={ERROR_ID} className="tp-tool-notice" data-tone="danger" role="alert" aria-live="polite">
              {errorText}
            </p>
          ) : null}

          <div className="tp-tool-group tp-tool-group--flush !gap-2">
            <span className="tp-tool-group-title">Affixes</span>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="tp-line-prefix" className="text-sm font-medium text-[var(--text)]">
                  {tw("line-prefix-suffix.prefixLabel")}
                </label>
                <input
                  id="tp-line-prefix"
                  className={selectClassName}
                  type="text"
                  value={prefix}
                  placeholder={tw("line-prefix-suffix.prefixPlaceholder")}
                  aria-describedby={describedBy}
                  onChange={(event) => setPrefix(event.target.value)}
                  spellCheck={false}
                  autoComplete="off"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="tp-line-suffix" className="text-sm font-medium text-[var(--text)]">
                  {tw("line-prefix-suffix.suffixLabel")}
                </label>
                <input
                  id="tp-line-suffix"
                  className={selectClassName}
                  type="text"
                  value={suffix}
                  placeholder={tw("line-prefix-suffix.suffixPlaceholder")}
                  aria-describedby={describedBy}
                  onChange={(event) => setSuffix(event.target.value)}
                  spellCheck={false}
                  autoComplete="off"
                />
              </div>
            </div>

            <span className="tp-tool-group-title mt-1">Line options</span>
            <div className="flex flex-wrap gap-x-5 gap-y-1.5">
              <CheckboxRow
                id="tp-line-skip-empty"
                label={tw("line-prefix-suffix.skipEmptyLabel")}
                checked={options.skipEmpty}
                onChange={(checked) => update({ skipEmpty: checked })}
              />
              <CheckboxRow
                id="tp-line-trim"
                label={tw("line-prefix-suffix.trimLabel")}
                checked={options.trim}
                onChange={(checked) => update({ trim: checked })}
              />
              <CheckboxRow
                id="tp-line-number"
                label={tw("line-prefix-suffix.numberLinesLabel")}
                checked={options.numberLines}
                onChange={(checked) => update({ numberLines: checked })}
              />
            </div>

            <details className="mt-1">
              <summary className="cursor-pointer text-xs font-semibold uppercase tracking-[0.06em] text-[var(--muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]">
                {tw("line-prefix-suffix.advancedTitle")}
              </summary>
              <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="tp-line-start" className="text-sm font-medium text-[var(--text)]">
                    {tw("line-prefix-suffix.startLabel")}
                  </label>
                  <NumberStepper
                    id="tp-line-start"
                    value={String(options.startAt)}
                    ariaLabel={tw("line-prefix-suffix.startLabel")}
                    increaseLabel={t("stepUp")}
                    decreaseLabel={t("stepDown")}
                    describedBy={describedBy}
                    min={1}
                    max={9999}
                    onValueChange={(value) => update({ startAt: Number(value) })}
                  />
                </div>
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {QUICK_STARTS.map((quick) => (
                  <Button
                    key={quick}
                    type="button"
                    size="sm"
                    variant={options.startAt === quick ? "default" : "secondary"}
                    onClick={() => update({ startAt: quick })}
                  >
                    {nf.format(quick)}
                  </Button>
                ))}
              </div>
            </details>
          </div>
        </ToolPane>
      }
      result={
        <ToolPane
          id="tp-line-result-title"
          title={tw("line-prefix-suffix.resultTitle")}
          hint={tw("line-prefix-suffix.resultHint")}
          result
          actions={
            <>
              <CopyButton className={COPY_BUTTON_CLASS} text={ready ? result.output : ""} label={t("copy")} copiedLabel={t("copied")} />
              <DownloadButton
                content={ready ? result.output : null}
                fileName={tw("line-prefix-suffix.downloadFileName")}
                label={t("download")}
                variant="secondary"
              />
            </>
          }
        >
          {ready ? (
            <div className="tp-tool-result !gap-2" aria-live="polite">
              <HeroValue
                label={tw("line-prefix-suffix.previewLabel")}
                value={outputPreview}
                note={`${tw("line-prefix-suffix.heroLabel")}: ${nf.format(result.outputLines)}`}
              />
              <dl className="tp-tool-stats !mb-0">
                <Stat label={t("lines")} value={nf.format(result.inputLines)} />
                <Stat label={tw("line-prefix-suffix.heroLabel")} value={nf.format(result.outputLines)} />
              </dl>
              <div
                className="tp-output-viewer tp-output-viewer--compact whitespace-pre-line"
                role="region"
                aria-label={tw("line-prefix-suffix.resultTitle")}
                aria-live="polite"
              >
                <code dir="ltr">{result.output}</code>
              </div>
            </div>
          ) : (
            <div aria-live="polite">
              <QuietEmpty
                title={tw("line-prefix-suffix.emptyTitle")}
                hint={errorText
                  ? tw("line-prefix-suffix.errorEmptyHint")
                  : tw("line-prefix-suffix.emptyHint")}
              />
            </div>
          )}
        </ToolPane>
      }
    />
  );
}
