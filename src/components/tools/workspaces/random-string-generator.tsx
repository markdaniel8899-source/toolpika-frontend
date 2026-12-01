"use client";

import { useCallback, useState } from "react";
import { useTranslations } from "next-intl";
import { AlertCircle, Check, Copy, Shuffle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  CheckboxRow,
  CopyButton,
  DownloadButton,
  NumberStepper,
  Stat,
  ToggleSwitch,
  ToolField,
  ToolPane,
  ToolShell,
  useCopyShortcut,
  usePersistedOptions,
  useToolNotice,
} from "@/components/tools/workspace-ui";
import {
  DEFAULT_OPTIONS,
  LIMITS,
  generateBatch,
  joinBatch,
  randomStringErrorCode,
  type RandomStringErrorCode,
  type RandomStringOptions,
} from "./random-string-generator.logic";

export default function RandomStringGenerator() {
  const t = useTranslations("toolUi");
  const tw = useTranslations("tools");
  const { options, update, reset: resetOptions } = usePersistedOptions<RandomStringOptions>(
    "toolpika:random-string-generator",
    DEFAULT_OPTIONS,
  );
  const { notice, showNotice, clearNotice } = useToolNotice();
  const [copiedRow, setCopiedRow] = useState<number | null>(null);

  const [results, setResults] = useState<string[]>([]);
  const [errorCode, setErrorCode] = useState<RandomStringErrorCode | null>(null);

  const noCharset = !options.lower && !options.upper && !options.digits && !options.symbols;
  const outputText = joinBatch(results);
  const downloadContent = outputText ? `${outputText}\n` : null;

  const generateWith = useCallback(
    (next: RandomStringOptions) => {
      clearNotice();
      try {
        setResults(generateBatch(next));
        setErrorCode(null);
      } catch (error) {
        setResults([]);
        setErrorCode(randomStringErrorCode(error));
      }
    },
    [clearNotice],
  );

  const handleGenerate = useCallback(() => {
    generateWith(options);
  }, [generateWith, options]);

  const copyShortcut = useCallback(() => {
    if (!outputText) return;
    navigator.clipboard.writeText(outputText).catch(() => {
      showNotice(tw("random-string-generator.copyUnavailable"));
    });
  }, [outputText, showNotice, tw]);
  useCopyShortcut(copyShortcut);

  const errorMessage = noCharset
    ? tw("random-string-generator.errorNoCharset")
    : errorCode === "unsupported"
      ? tw("random-string-generator.errorUnsupported")
      : errorCode === "invalidRange"
        ? tw("random-string-generator.errorInvalidRange")
        : errorCode === "failed"
          ? tw("random-string-generator.errorFailed")
          : "";

  const updateNumber = (field: "length" | "count", value: string) => {
    if (value.trim() === "") return;
    const parsed = Number(value);
    if (!Number.isFinite(parsed)) return;
    const next = Math.trunc(parsed);
    if (field === "length") update({ length: next });
    else update({ count: next });
  };

  const handleSample = () => {
    update(DEFAULT_OPTIONS);
    generateWith(DEFAULT_OPTIONS);
  };

  const handleReset = () => {
    resetOptions();
    setResults([]);
    setErrorCode(null);
    setCopiedRow(null);
    clearNotice();
  };

  const copyRow = async (index: number) => {
    const value = results[index];
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedRow(index);
      window.setTimeout(() => setCopiedRow(null), 1400);
    } catch {
      showNotice(tw("random-string-generator.copyUnavailable"));
    }
  };

  return (
    <ToolShell
      slug="random-string-generator"
      title={tw("random-string-generator.title")}
      icon="Shuffle"
      sampleLabel={tw("random-string-generator.trySample")}
      resetLabel={tw("random-string-generator.reset")}
      onSample={handleSample}
      onReset={handleReset}
      ribbonNote={tw("random-string-generator.ribbonNote")}
      input={
        <ToolPane
          id="random-string-settings-title"
          title={tw("random-string-generator.settingsTitle")}
        >
          <div className="tp-tool-group tp-tool-group--flush">
            <ToolField label={tw("random-string-generator.lengthLabel")} htmlFor="rs-length">
              <div className="relative">
                <NumberStepper
                  id="rs-length"
                  value={String(options.length)}
                  min={LIMITS.length.min}
                  max={LIMITS.length.max}
                  ariaLabel={tw("random-string-generator.lengthLabel")}
                  increaseLabel={t("stepUp")}
                  decreaseLabel={t("stepDown")}
                  onValueChange={(value) => updateNumber("length", value)}
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[var(--muted)]">
                  chars
                </span>
              </div>
            </ToolField>

            <ToolField label={tw("random-string-generator.countLabel")} htmlFor="rs-count">
              <div className="relative">
                <NumberStepper
                  id="rs-count"
                  value={String(options.count)}
                  min={LIMITS.count.min}
                  max={LIMITS.count.max}
                  ariaLabel={tw("random-string-generator.countLabel")}
                  increaseLabel={t("stepUp")}
                  decreaseLabel={t("stepDown")}
                  onValueChange={(value) => updateNumber("count", value)}
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[var(--muted)]">
                  strings
                </span>
              </div>
            </ToolField>
          </div>

          <div className="tp-tool-group">
            <p className="tp-tool-group-title" id="rs-charsets-title">
              {tw("random-string-generator.charsetsTitle")}
            </p>
            <div role="group" aria-labelledby="rs-charsets-title" className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <CheckboxRow id="rs-lower" label={tw("random-string-generator.lowerLabel")} checked={options.lower} onChange={(checked) => update({ lower: checked })} />
              <CheckboxRow id="rs-upper" label={tw("random-string-generator.upperLabel")} checked={options.upper} onChange={(checked) => update({ upper: checked })} />
              <CheckboxRow id="rs-digits" label={tw("random-string-generator.digitsLabel")} checked={options.digits} onChange={(checked) => update({ digits: checked })} />
              <CheckboxRow id="rs-symbols" label={tw("random-string-generator.symbolsLabel")} checked={options.symbols} onChange={(checked) => update({ symbols: checked })} />
            </div>
          </div>

          <div className="tp-tool-group tp-tool-group--flush">
            <div className="tp-check-row">
              <ToggleSwitch
                id="rs-look-alike"
                label={tw("random-string-generator.lookAlikeLabel")}
                checked={options.excludeLookAlike}
                onChange={() => update({ excludeLookAlike: !options.excludeLookAlike })}
              />
              <label htmlFor="rs-look-alike" className="tp-check-label">
                {tw("random-string-generator.lookAlikeLabel")}
              </label>
            </div>
          </div>

          <Button type="button" onClick={handleGenerate} disabled={noCharset}>
            <Shuffle aria-hidden="true" />
            {tw("random-string-generator.generate")}
          </Button>

          {errorMessage ? (
            <p className="tp-tool-error" id="rs-error" role="alert">
              {errorMessage}
            </p>
          ) : null}

          {notice ? (
            <p className="tp-tool-notice" role="status" aria-live="polite">
              <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
              {notice}
            </p>
          ) : null}
        </ToolPane>
      }
      result={
        <ToolPane
          id="random-string-result-title"
          title={t("result")}
          result
          actions={
            <>
              <CopyButton text={outputText} label={t("copy")} copiedLabel={t("copied")} />
              <DownloadButton content={downloadContent} fileName="random-strings.txt" label={t("download")} />
            </>
          }
          footer={
            <dl className="tp-tool-stats tp-tool-stats--inline">
              <Stat label={tw("random-string-generator.batchLabel")} value={results.length} />
              <Stat label={tw("random-string-generator.lengthLabel")} value={results[0]?.length ?? 0} />
              <Stat label={tw("random-string-generator.totalLabel")} value={outputText.length} />
            </dl>
          }
        >
          <div aria-live="polite">
            {results.length > 0 ? (
              <div className="tp-code-editor" dir="ltr">
                <div className="tp-code-editor-body">
                  {results.map((value, index) => (
                    <div className="tp-code-line group" key={`${value}-${index}`}>
                      <span className="tp-code-line-num" aria-hidden="true">{index + 1}</span>
                      <span className="tp-code-line-text flex-1">{value}</span>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        className="opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100"
                        aria-label={`${t("copy")} ${index + 1}`}
                        onClick={() => void copyRow(index)}
                      >
                        {copiedRow === index ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="tp-tool-empty">
                <span className="tp-tool-empty-icon" aria-hidden="true"><Shuffle /></span>
                <span className="tp-tool-empty-title">{tw("random-string-generator.emptyTitle")}</span>
                <p className="tp-tool-empty-hint">{tw("random-string-generator.emptyHint")}</p>
              </div>
            )}
          </div>
        </ToolPane>
      }
    />
  );
}
