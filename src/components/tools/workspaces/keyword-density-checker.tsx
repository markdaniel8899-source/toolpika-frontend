"use client";

import { useCallback, useMemo, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Hash } from "lucide-react";
import {
  CopyButton,
  DownloadButton,
  NumberStepper,
  ToggleSwitch,
  ToolBadge,
  ToolField,
  ToolPane,
  ToolShell,
  useCopyShortcut,
  useDebounced,
  usePersistedOptions,
  useToolNotice,
} from "@/components/tools/workspace-ui";
import {
  analyzeDensity,
  DEFAULT_DENSITY_OPTIONS,
  formatDensityReport,
  MAX_WORD_LENGTH,
  MIN_WORD_LENGTH,
  TOP_WORDS,
  type DensityOptions,
} from "./keyword-density-checker.logic";

const ERROR_ID = "tp-density-error";
const INDIGO_ACTION =
  "border-[var(--accent)] bg-[var(--accent)] text-white hover:border-[var(--accent)] hover:bg-[var(--accent)]";

/** Quiet, borderless waiting state for the result pane. */
function ResultEmpty({
  icon,
  title,
  hint,
}: {
  icon: ReactNode;
  title: string;
  hint?: string;
}) {
  return (
    <div className="flex min-h-[180px] flex-col items-center justify-center gap-2 px-5 py-10 text-center">
      <span
        className="grid h-11 w-11 place-items-center rounded-xl bg-[var(--accent-wash)] text-[var(--accent)]"
        aria-hidden="true"
      >
        {icon}
      </span>
      <p className="m-0 text-sm font-semibold text-[var(--text)]">{title}</p>
      {hint ? (
        <p className="m-0 max-w-[38ch] text-xs leading-[1.6] text-[var(--muted)]">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export default function KeywordDensityChecker() {
  const t = useTranslations("toolUi");
  const tw = useTranslations("tools");
  const [text, setText] = useState("");
  const { options, update, reset: resetOptions } = usePersistedOptions<DensityOptions>(
    "toolpika:keyword-density-checker",
    DEFAULT_DENSITY_OPTIONS,
  );
  const { notice, showNotice, clearNotice } = useToolNotice();

  const debounced = useDebounced(
    useMemo(() => ({ text, options }), [text, options]),
    180,
  );
  const result = useMemo(
    () => analyzeDensity(debounced.text, debounced.options),
    [debounced],
  );

  const errorText = result.error
    ? `${tw("keyword-density-checker.errorTooLarge")} ${tw("keyword-density-checker.fixTooLarge")}`
    : "";
  const ready = text.length > 0 && !result.error;
  const describedBy = errorText ? ERROR_ID : undefined;

  const reportText = useMemo(
    () =>
      formatDensityReport(result, {
        title: tw("keyword-density-checker.reportTitle"),
        total: tw("keyword-density-checker.reportTotal"),
        unique: tw("keyword-density-checker.reportUnique"),
        top: tw("keyword-density-checker.reportTop", { count: TOP_WORDS }),
        word: tw("keyword-density-checker.columnWord"),
        count: tw("keyword-density-checker.columnCount"),
        share: tw("keyword-density-checker.columnShare"),
      }),
    [result, tw],
  );

  const handleCopyShortcut = useCallback(() => {
    if (!ready || !reportText) return;
    void navigator.clipboard.writeText(reportText).catch(() => {
      showNotice(tw("keyword-density-checker.clipboardUnavailable"));
    });
  }, [ready, reportText, showNotice, tw]);
  useCopyShortcut(handleCopyShortcut);

  const handleSample = () => {
    setText(
      "Good content uses clear words. Clear words help readers, and clear words help search engines understand your content.",
    );
    update(DEFAULT_DENSITY_OPTIONS);
    clearNotice();
  };

  const handleReset = () => {
    setText("");
    resetOptions();
    clearNotice();
  };

  return (
    <ToolShell
      slug="keyword-density-checker"
      title={tw("keyword-density-checker.title")}
      icon="Hash"
      sampleLabel={tw("keyword-density-checker.trySample")}
      resetLabel={tw("keyword-density-checker.reset")}
      notice={notice}
      onSample={handleSample}
      onReset={handleReset}
      input={
        <ToolPane
          id="tp-density-input-title"
          title={tw("keyword-density-checker.inputTitle")}
        >
          <div>
            <label className="tp-tool-label" htmlFor="tp-density-text">
              {tw("keyword-density-checker.textLabel")}
            </label>
            <textarea
              id="tp-density-text"
              className="tp-tool-editor"
              value={text}
              onChange={(event) => setText(event.target.value)}
              placeholder={t("startTyping")}
              aria-describedby={describedBy}
              spellCheck={false}
            />
          </div>

          <div className="tp-tool-group !gap-2 !p-2.5">
            <p className="tp-tool-group-title">{tw("keyword-density-checker.optionsTitle")}</p>
            <ToolField
              label={tw("keyword-density-checker.minWordLengthLabel")}
              htmlFor="tp-density-min-length"
            >
              <NumberStepper
                id="tp-density-min-length"
                value={String(options.minWordLength)}
                min={MIN_WORD_LENGTH}
                max={MAX_WORD_LENGTH}
                ariaLabel={tw("keyword-density-checker.minWordLengthLabel")}
                increaseLabel={t("stepUp")}
                decreaseLabel={t("stepDown")}
                onValueChange={(next) => {
                  update({ minWordLength: Number(next) });
                }}
                className="[&_input]:[appearance:textfield] [&_input::-webkit-inner-spin-button]:appearance-none [&_input::-webkit-outer-spin-button]:appearance-none"
              />
            </ToolField>
            <div className="grid grid-cols-1 gap-1.5 min-[420px]:grid-cols-2">
              <div className="tp-check-row">
                <ToggleSwitch
                  id="tp-density-ignore-case"
                  label={tw("keyword-density-checker.ignoreCase")}
                  checked={options.ignoreCase}
                  onChange={() => update({ ignoreCase: !options.ignoreCase })}
                />
                <label htmlFor="tp-density-ignore-case" className="tp-check-label">
                  {tw("keyword-density-checker.ignoreCase")}
                </label>
              </div>
              <div className="tp-check-row">
                <ToggleSwitch
                  id="tp-density-stopwords"
                  label={tw("keyword-density-checker.excludeStopwords")}
                  checked={options.excludeStopwords}
                  onChange={() => update({ excludeStopwords: !options.excludeStopwords })}
                />
                <label htmlFor="tp-density-stopwords" className="tp-check-label">
                  {tw("keyword-density-checker.excludeStopwords")}
                </label>
              </div>
            </div>
          </div>

          {errorText ? (
            <p id={ERROR_ID} className="tp-tool-error" role="alert">
              {errorText}
            </p>
          ) : null}
        </ToolPane>
      }
      result={
        <ToolPane
          id="tp-density-result-title"
          title={t("result")}
          result
          actions={
            <>
              {ready ? (
                <ToolBadge tone="accent">
                  {tw("keyword-density-checker.totalWords", { count: result.total })}
                </ToolBadge>
              ) : null}
              <CopyButton
                text={ready ? reportText : ""}
                label={t("copy")}
                copiedLabel={t("copied")}
                className={INDIGO_ACTION}
              />
              <DownloadButton
                content={ready ? reportText : null}
                fileName="keyword-density-report.txt"
                label={t("download")}
                className={INDIGO_ACTION}
              />
            </>
          }
        >
          {!ready ? (
            <div aria-live="polite">
              <ResultEmpty
                icon={<Hash aria-hidden="true" />}
                title={
                  errorText
                    ? tw("keyword-density-checker.errorTitle")
                    : tw("keyword-density-checker.emptyTitle")
                }
                hint={
                  errorText
                    ? tw("keyword-density-checker.errorEmptyHint")
                    : tw("keyword-density-checker.emptyHint")
                }
              />
            </div>
          ) : (
            <div className="tp-tool-result" aria-live="polite">
              {result.rows.length === 0 ? (
                <ResultEmpty
                  icon={<Hash aria-hidden="true" />}
                  title={tw("keyword-density-checker.emptyTitle")}
                  hint={tw("keyword-density-checker.emptyHint")}
                />
              ) : (
                <>
                  <dl className="m-0 grid grid-cols-2 gap-3">
                    <div className="min-w-0 rounded-xl border border-[var(--accent)] bg-[var(--accent-wash)] px-4 py-3">
                      <dt className="m-0 text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--muted)]">
                        {tw("keyword-density-checker.reportTotal")}
                      </dt>
                      <dd className="m-0 mt-1 text-2xl font-bold leading-none tabular-nums text-[var(--accent)]">
                        {result.total}
                      </dd>
                    </div>
                    <div className="min-w-0 rounded-xl border border-[var(--accent)] bg-[var(--accent-wash)] px-4 py-3">
                      <dt className="m-0 text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--muted)]">
                        {tw("keyword-density-checker.uniqueWords")}
                      </dt>
                      <dd className="m-0 mt-1 text-2xl font-bold leading-none tabular-nums text-[var(--accent)]">
                        {result.unique}
                      </dd>
                    </div>
                  </dl>

                  <p className="m-0 text-[12px] leading-[1.6] text-[var(--muted)]">
                    {tw("keyword-density-checker.topHint", { count: TOP_WORDS })}
                  </p>

                  <div
                    className="overflow-hidden rounded-xl bg-[var(--surface)]"
                    role="table"
                    aria-label={tw("keyword-density-checker.tableLabel")}
                  >
                    <div
                      className="grid grid-cols-[minmax(0,1fr)_72px_80px] items-center gap-3 rounded-t-xl bg-[var(--surface-raised)] px-4 py-2.5"
                      role="row"
                    >
                      <span role="columnheader" className="text-left text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--muted)]">
                        {tw("keyword-density-checker.columnWord")}
                      </span>
                      <span role="columnheader" className="text-right text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--muted)]">
                        {tw("keyword-density-checker.columnCount")}
                      </span>
                      <span role="columnheader" className="text-right text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--muted)]">
                        {tw("keyword-density-checker.columnShare")}
                      </span>
                    </div>
                    <div className="max-h-[320px] overflow-auto">
                      {result.rows.map((row) => (
                        <div
                          className="grid grid-cols-[minmax(0,1fr)_72px_80px] items-center gap-3 px-4 py-2.5 text-[13px] leading-[1.5] hover:bg-[var(--surface-raised)]"
                          role="row"
                          key={row.key}
                        >
                          <span role="cell" className="min-w-0 break-words font-medium text-[var(--text)]">
                            {row.word}
                          </span>
                          <span role="cell" className="text-right font-semibold tabular-nums text-[var(--accent)]">
                            {row.count}
                          </span>
                          <span role="cell" className="text-right font-semibold tabular-nums text-[var(--accent)]">
                            {row.percent}%
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>
          )}
        </ToolPane>
      }
    />
  );
}
