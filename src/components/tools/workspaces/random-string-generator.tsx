"use client";

import { useCallback, useState } from "react";
import { useTranslations } from "next-intl";
import { Check, Copy, Download, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  ToolBadge,
  ToolPane,
  ToolShell,
  selectClassName,
  usePersistedOptions,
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

type Charset = "alnum" | "hex" | "b64" | "num" | "custom";

const PRESET_POOLS: Partial<Record<Charset, string>> = {
  hex: "0123456789abcdef",
  b64: "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_",
  num: "0123456789",
};

export default function RandomStringGenerator() {
  const t = useTranslations("toolUi");
  const tw = useTranslations("tools");
  const { options, update, reset: resetOptions } = usePersistedOptions<RandomStringOptions>(
    "toolpika:random-string-generator",
    DEFAULT_OPTIONS,
  );
  const [charset, setCharset] = useState<Charset>("alnum");
  const [custom, setCustom] = useState("abcXYZ019!@#");
  const [results, setResults] = useState<string[]>([]);
  const [errorCode, setErrorCode] = useState<RandomStringErrorCode | null>(null);
  const [copiedRow, setCopiedRow] = useState<number | null>(null);

  const current = useCallback((): RandomStringOptions => ({
    ...options,
    customPool: charset === "custom" ? custom : PRESET_POOLS[charset],
  }), [options, charset, custom]);

  const generate = useCallback(() => {
    try {
      setResults(generateBatch(current()));
      setErrorCode(null);
    } catch (error) {
      setResults([]);
      setErrorCode(randomStringErrorCode(error));
    }
  }, [current]);

  const outputText = joinBatch(results);

  const copyRow = async (index: number) => {
    const value = results[index];
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedRow(index);
      window.setTimeout(() => setCopiedRow(null), 1200);
    } catch { /* Clipboard access may be blocked. */ }
  };

  const download = () => {
    if (!outputText) return;
    const blob = new Blob([`${outputText}\n`], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "random-strings.txt";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleSample = () => {
    resetOptions();
    setCharset("alnum");
    setCustom("abcXYZ019!@#");
    setResults(generateBatch({ ...DEFAULT_OPTIONS, count: 5 }));
    setErrorCode(null);
  };

  const handleReset = () => {
    resetOptions();
    setCharset("alnum");
    setCustom("abcXYZ019!@#");
    setResults([]);
    setErrorCode(null);
  };

  const errorMessage = errorCode
    ? errorCode === "unsupported"
      ? tw("random-string-generator.errorUnsupported")
      : errorCode === "noCharset"
        ? tw("random-string-generator.errorNoCharset")
        : errorCode === "invalidRange"
          ? tw("random-string-generator.errorInvalidRange")
          : tw("random-string-generator.errorFailed")
    : "";

  const updateNumber = (field: "length" | "count", value: string) => {
    if (!value.trim()) return;
    const limit = LIMITS[field];
    update({ [field]: Math.min(limit.max, Math.max(limit.min, Math.trunc(Number(value) || limit.min))) });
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
      notice={errorMessage || undefined}
      noticeTone="danger"
      bodyClassName="tp-image-body--7-5"
      input={
        <ToolPane
          id="random-string-output-title"
          title={tw("random-string-generator.outputLabel")}
          actions={
            <>
              <Button type="button" variant="secondary" size="sm" onClick={generate}>
                <RefreshCw aria-hidden="true" />
                {tw("random-string-generator.regenerate")}
              </Button>
              <Button type="button" variant="secondary" size="sm" onClick={() => void navigator.clipboard?.writeText(outputText)} disabled={!outputText}>
                <Copy aria-hidden="true" />
                {tw("random-string-generator.copyAll")}
              </Button>
              <Button type="button" variant="secondary" size="sm" onClick={download} disabled={!outputText}>
                <Download aria-hidden="true" />
                {tw("random-string-generator.downloadTxt")}
              </Button>
            </>
          }
        >
          <div className="tp-code-editor tp-code-editor--dark" aria-live="polite">
            <div className="tp-code-editor-body">
              {results.length > 0 ? results.map((value, index) => (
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
              )) : (
                <div className="tp-image-empty">{tw("random-string-generator.emptyHint")}</div>
              )}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <ToolBadge tone="neutral">{`${results.length} ${results.length === 1 ? tw("random-string-generator.stringOne") : tw("random-string-generator.stringMany")}`}</ToolBadge>
            <ToolBadge tone="accent">{tw("random-string-generator.cryptoRandom")}</ToolBadge>
          </div>
        </ToolPane>
      }
      result={
        <ToolPane id="random-string-controls-title" title={tw("random-string-generator.settingsTitle")}>
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1" htmlFor="rs-length">
              <span className="tp-tool-label">{tw("random-string-generator.lengthLabel")}</span>
              <div className="relative">
                <input id="rs-length" type="number" min={LIMITS.length.min} max={LIMITS.length.max} value={options.length} className={`${selectClassName} pr-16`} onChange={(event) => updateNumber("length", event.target.value)} />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[var(--muted)]">chars</span>
              </div>
            </label>
            <label className="flex flex-col gap-1" htmlFor="rs-count">
              <span className="tp-tool-label">{tw("random-string-generator.countLabel")}</span>
              <div className="relative">
                <input id="rs-count" type="number" min={LIMITS.count.min} max={LIMITS.count.max} value={options.count} className={`${selectClassName} pr-20`} onChange={(event) => updateNumber("count", event.target.value)} />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[var(--muted)]">strings</span>
              </div>
            </label>
          </div>

          <p className="tp-tool-label" style={{ marginTop: 16 }}>{tw("random-string-generator.charsetTitle")}</p>
          <div className="tp-image-pills">
            {([
              { value: "alnum" as const, label: tw("random-string-generator.charsetAlnum") },
              { value: "hex" as const, label: tw("random-string-generator.charsetHex") },
              { value: "b64" as const, label: tw("random-string-generator.charsetB64") },
              { value: "num" as const, label: tw("random-string-generator.charsetNum") },
              { value: "custom" as const, label: tw("random-string-generator.charsetCustom") },
            ]).map((item) => (
              <button key={item.value} type="button" className="tp-image-pill" aria-pressed={charset === item.value} onClick={() => setCharset(item.value)}>
                {item.label}
              </button>
            ))}
          </div>

          {charset === "custom" ? (
            <label className="flex flex-col gap-1" htmlFor="rs-custom" style={{ marginTop: 10 }}>
              <span className="tp-tool-label">{tw("random-string-generator.customCharacters")}</span>
              <input id="rs-custom" className={selectClassName} value={custom} spellCheck={false} onChange={(event) => setCustom(event.target.value)} />
            </label>
          ) : null}

          <p className="tp-tool-hint">{tw("random-string-generator.note")}</p>
        </ToolPane>
      }
    />
  );
}
