"use client";

import { useCallback, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ArrowDownUp } from "lucide-react";
import {
  CheckboxRow,
  CopyButton,
  HeroValue,
  SegmentedControl,
  Stat,
  ToolField,
  ToolPane,
  ToolShell,
  useCopyShortcut,
  usePersistedOptions,
} from "@/components/tools/workspace-ui";
import { calculateReverseText, type ReverseMode } from "./reverse-text.logic";

const ERROR_ID = "tp-reverse-text-error";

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

export default function ReverseText() {
  const t = useTranslations("toolUi");
  const tw = useTranslations("tools");
  const locale = useLocale();

  const { options, update, reset: resetOptions } = usePersistedOptions<{
    mode: ReverseMode;
    trimWhitespace: boolean;
    preserveCase: boolean;
  }>("toolpika:reverse-text", { mode: "characters", trimWhitespace: false, preserveCase: false });
  const mode = options.mode;

  const [text, setText] = useState("");
  const input = useMemo(
    () => ({ text, mode, trimWhitespace: options.trimWhitespace, preserveCase: options.preserveCase }),
    [text, mode, options.trimWhitespace, options.preserveCase],
  );
  const calculation = useMemo(() => calculateReverseText(input), [input]);
  const value = calculation.value;

  const errorText = calculation.error
    ? `${tw("reverse-text.errorEmpty")} ${tw("reverse-text.fixEmpty")}`
    : "";
  const describedBy = errorText ? ERROR_ID : undefined;
  const ready = Boolean(value && !errorText);

  const nf = useMemo(
    () => new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }),
    [locale],
  );
  const modeLabel =
    mode === "characters"
      ? tw("reverse-text.modeCharacters")
      : mode === "words"
        ? tw("reverse-text.modeWords")
        : mode === "lines"
          ? tw("reverse-text.modeLines")
          : tw("reverse-text.modeLetters");
  const outputPreview = value ? value.output.split("\n")[0].slice(0, 64) : "";

  const handleCopyShortcut = useCallback(() => {
    if (value?.output) void navigator.clipboard.writeText(value.output).catch(() => {});
  }, [value]);
  useCopyShortcut(handleCopyShortcut);

  const handleSample = () => {
    update({ mode: "words", trimWhitespace: false, preserveCase: false });
    setText(tw("reverse-text.sampleText"));
  };
  const handleReset = () => {
    resetOptions();
    setText("");
  };

  return (
    <ToolShell
      slug="reverse-text"
      title={tw("reverse-text.title")}
      icon="ArrowDownUp"
      sampleLabel={tw("reverse-text.trySample")}
      resetLabel={tw("reverse-text.reset")}
      onSample={handleSample}
      onReset={handleReset}
      ribbonNote={tw("reverse-text.privacyRibbon")}
      input={
        <ToolPane id="tp-reverse-text-input-title" title={tw("reverse-text.inputTitle")} hint={tw("reverse-text.inputHint")}>
          <div className="-mt-1 flex flex-col gap-2">
            <ToolField label={tw("reverse-text.textLabel")} htmlFor="tp-reverse-text-text" hint={tw("reverse-text.textHint")}>
              <textarea
                id="tp-reverse-text-text"
                className="tp-field-input tp-tool-editor !min-h-[120px]"
                value={text}
                rows={4}
                placeholder={tw("reverse-text.textPlaceholder")}
                aria-describedby={describedBy}
                onChange={(event) => setText(event.target.value)}
                spellCheck={false}
              />
            </ToolField>

            <div className="tp-tool-group tp-tool-group--flush !gap-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="tp-tool-group-title">{tw("reverse-text.modeLabel")}</span>
                <button
                  type="button"
                  className="tp-date-today"
                  onClick={() => update({ mode: mode === "characters" ? "words" : "characters" })}
                >
                  {mode === "characters" ? "Use words" : "Use characters"}
                </button>
              </div>
              <div className="[&_.tp-tool-segment]:!flex [&_.tp-tool-segment]:!w-full [&_.tp-tool-segment>button]:!flex-1 [&_.tp-tool-segment>button]:!text-center">
                <SegmentedControl<ReverseMode>
                  label={tw("reverse-text.modeLabel")}
                  value={mode}
                  options={[
                    { value: "characters", label: tw("reverse-text.modeCharacters") },
                    { value: "words", label: tw("reverse-text.modeWords") },
                    { value: "lines", label: tw("reverse-text.modeLines") },
                    { value: "letters", label: tw("reverse-text.modeLetters") },
                  ]}
                  onChange={(next) => update({ mode: next })}
                />
              </div>

              <span className="tp-tool-group-title mt-0.5">Options</span>
              <div className="grid grid-cols-1 gap-1.5 min-[420px]:grid-cols-2">
                <CheckboxRow id="tp-reverse-text-trim" label={tw("reverse-text.trimLabel")} checked={options.trimWhitespace} onChange={(checked) => update({ trimWhitespace: checked })} />
                <CheckboxRow id="tp-reverse-text-case" label={tw("reverse-text.preserveCaseLabel")} checked={options.preserveCase} onChange={(checked) => update({ preserveCase: checked })} />
              </div>
            </div>

            {errorText ? <p id={ERROR_ID} className="tp-tool-error" role="alert">{errorText}</p> : null}
          </div>
        </ToolPane>
      }
      result={
        <ToolPane
          id="tp-reverse-text-result-title"
          title={t("result")}
          result
          actions={<CopyButton className={COPY_BUTTON_CLASS} text={ready && value ? value.output : ""} label={t("copy")} copiedLabel={t("copied")} />}
        >
          {!ready || !value ? (
            <div aria-live="polite">
              <QuietEmpty title={errorText ? tw("reverse-text.errorTitle") : tw("reverse-text.emptyTitle")} hint={errorText ? tw("reverse-text.errorHint") : tw("reverse-text.emptyHint")} />
            </div>
          ) : (
            <div className="tp-tool-result !gap-2" aria-live="polite">
              <HeroValue label={tw("reverse-text.heroLabel")} value={outputPreview} note={modeLabel} />
              <dl className="tp-tool-stats !mb-0">
                <Stat label={tw("reverse-text.charactersLabel")} value={nf.format(value.characters)} />
                <Stat label={tw("reverse-text.wordsLabel")} value={nf.format(value.words)} />
                <Stat label={tw("reverse-text.outputCharactersLabel")} value={nf.format(value.outputCharacters)} />
              </dl>
              <div className="tp-tool-group tp-tool-group--flush !gap-1">
                <span className="tp-tool-label !mb-0">{tw("reverse-text.previewLabel")}</span>
                <div className="tp-tool-code whitespace-pre-line !min-h-[96px]"><code dir="ltr">{value.output}</code></div>
              </div>
            </div>
          )}
        </ToolPane>
      }
    />
  );
}
