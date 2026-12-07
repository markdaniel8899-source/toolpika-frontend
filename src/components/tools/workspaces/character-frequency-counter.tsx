"use client";

import { useCallback, useMemo, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Hash } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DownloadButton,
  ToolBadge,
  ToolPane,
  ToolShell,
  useCopyFeedback,
  useCopyShortcut,
  useDebounced,
  usePersistedOptions,
  useToolNotice,
} from "@/components/tools/workspace-ui";
import { cn } from "@/lib/utils";
import {
  countCharacters,
  DEFAULT_FREQUENCY_OPTIONS,
  formatFrequencyText,
  type FrequencyErrorCode,
  type FrequencyOptions,
  type FrequencyRow,
} from "./character-frequency-counter.logic";

const SAMPLE_TEXT = "banana bandana banana\nBanana!";
const ERROR_ID = "tp-frequency-error";

function InlineSwitch({
  id,
  label,
  checked,
  onChange,
}: {
  id: string;
  label: string;
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <div className="flex items-center gap-2">
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={onChange}
        className={cn("tp-tool-switch", checked && "is-checked")}
      >
        <span className="tp-tool-switch-knob" aria-hidden="true" />
      </button>
      <label htmlFor={id} className="cursor-pointer text-xs text-[var(--text)]">
        {label}
      </label>
    </div>
  );
}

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

export default function CharacterFrequencyCounter() {
  const t = useTranslations("toolUi");
  const tw = useTranslations("tools");
  const [text, setText] = useState("");
  const { options, update, reset: resetOptions } = usePersistedOptions<FrequencyOptions>(
    "toolpika:character-frequency-counter",
    DEFAULT_FREQUENCY_OPTIONS,
  );
  const { notice, clearNotice } = useToolNotice();
  const { copied, copy, reset: resetCopy } = useCopyFeedback();

  const input = useDebounced(
    useMemo(() => ({ text, options }), [text, options]),
    180,
  );

  const result = useMemo(
    () => countCharacters(input.text, input.options),
    [input],
  );

  const errorMessage = (code: FrequencyErrorCode | undefined) => {
    switch (code) {
      case "TOO_LARGE":
        return `${tw("character-frequency-counter.errorTooLarge")} ${tw("character-frequency-counter.fixTooLarge")}`;
      default:
        return "";
    }
  };
  const errorText = errorMessage(result.error?.code);
  const ready = text.length > 0 && !result.error;
  const describedBy = errorText ? ERROR_ID : undefined;

  const labelFor = useCallback(
    (row: FrequencyRow) => {
      switch (row.whitespace) {
        case "space":
          return tw("character-frequency-counter.spaceLabel");
        case "tab":
          return tw("character-frequency-counter.tabLabel");
        case "newline":
          return tw("character-frequency-counter.newlineLabel");
        case "return":
          return tw("character-frequency-counter.returnLabel");
        default:
          return row.char;
      }
    },
    [tw],
  );

  const tableText = useMemo(
    () =>
      formatFrequencyText(result.rows, labelFor, {
        character: tw("character-frequency-counter.columnCharacter"),
        count: tw("character-frequency-counter.columnCount"),
        share: tw("character-frequency-counter.columnShare"),
      }),
    [labelFor, result.rows, tw],
  );

  const handleCopy = useCallback(() => {
    if (!ready || !tableText) return;
    void copy(tableText);
  }, [copy, ready, tableText]);
  useCopyShortcut(handleCopy);

  const handleSample = () => {
    setText(SAMPLE_TEXT);
    update(DEFAULT_FREQUENCY_OPTIONS);
    resetCopy();
    clearNotice();
  };

  const handleReset = () => {
    setText("");
    resetOptions();
    resetCopy();
    clearNotice();
  };

  return (
    <ToolShell
      slug="character-frequency-counter"
      title={tw("character-frequency-counter.title")}
      icon="Hash"
      sampleLabel={tw("character-frequency-counter.trySample")}
      resetLabel={tw("character-frequency-counter.reset")}
      notice={notice}
      onSample={handleSample}
      onReset={handleReset}
      input={
        <ToolPane
          id="cfc-input-title"
          title={tw("character-frequency-counter.inputTitle")}
        >
          <div className="flex flex-1 flex-col gap-2">
            <div>
              <label className="tp-tool-label" htmlFor="cfc-text">
                {tw("character-frequency-counter.textLabel")}
              </label>
              <textarea
                id="cfc-text"
                className="tp-tool-editor"
                value={text}
                onChange={(event) => {
                  setText(event.target.value);
                  resetCopy();
                }}
                placeholder={t("startTyping")}
                aria-describedby={describedBy}
                spellCheck={false}
              />
            </div>

            <div className="tp-tool-group !gap-1.5 !p-2.5">
              <p className="tp-tool-group-title">{tw("character-frequency-counter.optionsTitle")}</p>
              <div className="grid grid-cols-1 gap-x-4 gap-y-1.5 min-[420px]:grid-cols-2">
                <InlineSwitch
                  id="cfc-case"
                  label={tw("character-frequency-counter.ignoreCase")}
                  checked={options.ignoreCase}
                  onChange={() => {
                    update({ ignoreCase: !options.ignoreCase });
                    resetCopy();
                  }}
                />
                <InlineSwitch
                  id="cfc-spaces"
                  label={tw("character-frequency-counter.ignoreSpaces")}
                  checked={options.ignoreSpaces}
                  onChange={() => {
                    update({ ignoreSpaces: !options.ignoreSpaces });
                    resetCopy();
                  }}
                />
                <InlineSwitch
                  id="cfc-punctuation"
                  label={tw("character-frequency-counter.includePunctuation")}
                  checked={options.includePunctuation}
                  onChange={() => {
                    update({ includePunctuation: !options.includePunctuation });
                    resetCopy();
                  }}
                />
              </div>
            </div>

            {errorText ? (
              <p id={ERROR_ID} className="tp-tool-error" role="alert">
                {errorText}
              </p>
            ) : null}
          </div>
        </ToolPane>
      }
      result={
        <ToolPane
          id="cfc-result-title"
          title={t("result")}
          result
          actions={
            <>
              {ready ? (
                <ToolBadge tone="accent">
                  {tw("character-frequency-counter.totalCount", { count: result.total })}
                </ToolBadge>
              ) : null}
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={handleCopy}
                disabled={!ready || result.rows.length === 0}
              >
                {copied ? t("copied") : t("copy")}
              </Button>
              <DownloadButton
                content={ready ? tableText : null}
                fileName="character-frequency.txt"
                label={t("download")}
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
                    ? tw("character-frequency-counter.errorTitle")
                    : tw("character-frequency-counter.emptyTitle")
                }
                hint={
                  errorText
                    ? tw("character-frequency-counter.errorEmptyHint")
                    : tw("character-frequency-counter.emptyHint")
                }
              />
            </div>
          ) : (
            <div className="tp-tool-result" aria-live="polite">
              {result.rows.length === 0 ? (
                <ResultEmpty
                  icon={<Hash aria-hidden="true" />}
                  title={tw("character-frequency-counter.emptyTitle")}
                  hint={tw("character-frequency-counter.emptyHint")}
                />
              ) : (
                <>
                  <div className="flex flex-wrap items-end justify-between gap-3 rounded-xl border border-[var(--accent)] bg-[var(--accent-wash)] px-4 py-3">
                    <div>
                      <p className="m-0 text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--muted)]">
                        {tw("character-frequency-counter.columnCount")}
                      </p>
                      <strong className="mt-1 block text-2xl font-bold leading-none tabular-nums text-[var(--accent)]">
                        {result.total}
                      </strong>
                    </div>
                    <p className="m-0 text-[12px] leading-[1.6] text-[var(--muted)]">
                      {tw("character-frequency-counter.shortDesc")}
                    </p>
                  </div>

                  <div
                    className="overflow-hidden rounded-xl bg-[var(--surface)]"
                    role="table"
                    aria-label={tw("character-frequency-counter.tableLabel")}
                  >
                    <div
                      className="grid grid-cols-[minmax(0,1fr)_72px_72px] items-center gap-3 rounded-t-xl bg-[var(--surface-raised)] px-4 py-2.5"
                      role="row"
                    >
                      <span role="columnheader" className="text-left text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--muted)]">
                        {tw("character-frequency-counter.columnCharacter")}
                      </span>
                      <span role="columnheader" className="text-right text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--muted)]">
                        {tw("character-frequency-counter.columnCount")}
                      </span>
                      <span role="columnheader" className="text-right text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--muted)]">
                        {tw("character-frequency-counter.columnShare")}
                      </span>
                    </div>
                    <div className="max-h-[320px] overflow-auto">
                      {result.rows.map((row) => (
                        <div
                          className="grid grid-cols-[minmax(0,1fr)_72px_72px] items-center gap-3 px-4 py-2.5 text-[13px] leading-[1.5] hover:bg-[var(--surface-raised)]"
                          role="row"
                          key={row.key}
                        >
                          <span role="cell" className="min-w-0 break-words font-medium text-[var(--text)]">
                            {labelFor(row)}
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

                  <p className="m-0 text-[12px] leading-[1.6] text-[var(--muted)]">
                    {tw("character-frequency-counter.shortcutHint")}
                  </p>
                </>
              )}
            </div>
          )}
        </ToolPane>
      }
    />
  );
}
