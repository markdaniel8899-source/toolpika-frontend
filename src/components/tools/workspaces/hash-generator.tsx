"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Check, ClipboardPaste, Copy, FileUp, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  CopyButton,
  DownloadButton,
  SegmentedControl,
  ToolBadge,
  ToolPane,
  ToolShell,
  selectClassName,
  useCopyFeedback,
  useCopyShortcut,
  useDebounced,
  usePersistedOptions,
  useToolNotice,
} from "../workspace-ui";
import {
  DIGEST_BITS,
  MAX_FILE_BYTES,
  MAX_TEXT_CHARS,
  formatBytes,
  hashErrorCode,
  hashFile,
  hashText,
  type HashAlgorithm,
  type HashErrorCode,
} from "./hash-generator.logic";

type HashOptions = { algorithm: HashAlgorithm };
type Source = { kind: "text" } | { kind: "file"; name: string; size: number };

const DEFAULT_OPTIONS: HashOptions = { algorithm: "SHA-256" };
const SAMPLE_TEXT = "hello";
const ALGORITHMS: HashAlgorithm[] = ["SHA-1", "SHA-256", "SHA-384", "SHA-512"];
const ALGORITHM_LABELS: Record<HashAlgorithm, string> = {
  "SHA-1": "SHA-1",
  "SHA-256": "SHA-256",
  "SHA-384": "SHA-384",
  "SHA-512": "SHA-512",
};

export default function HashGenerator() {
  const t = useTranslations("toolUi");
  const tw = useTranslations("tools");
  const { options, update, reset: resetOptions } = usePersistedOptions(
    "toolpika:hash-generator:options",
    DEFAULT_OPTIONS,
  );
  const { notice, showNotice, clearNotice } = useToolNotice();
  const { copied, copy, reset: resetCopied } = useCopyFeedback();

  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [source, setSource] = useState<Source>({ kind: "text" });
  const [dragging, setDragging] = useState(false);
  const [digests, setDigests] = useState<Partial<Record<HashAlgorithm, string>>>({});
  const [hashing, setHashing] = useState(false);
  const [errorCode, setErrorCode] = useState<HashErrorCode | null>(null);
  const [uppercase, setUppercase] = useState(false);
  const [verify, setVerify] = useState("");

  const debouncedText = useDebounced(text, 220);
  const requestRef = useRef(0);
  const textRef = useRef<HTMLTextAreaElement | null>(null);

  const algorithm = options.algorithm;

  useEffect(() => {
    return () => {
      requestRef.current += 1;
    };
  }, []);

  useEffect(() => {
    const requestId = ++requestRef.current;

    const settle = (code: HashErrorCode | null, value: Partial<Record<HashAlgorithm, string>> = {}) => {
      if (requestRef.current !== requestId) return;
      setErrorCode(code);
      setDigests(code ? {} : value);
      setHashing(false);
    };

    const run = async () => {
      await Promise.resolve();
      if (requestRef.current !== requestId) return;

      setDigests({});
      setErrorCode(null);
      setHashing(true);

      try {
        const compute = async (name: HashAlgorithm) => {
          if (source.kind === "file") {
            if (!file || file.size > MAX_FILE_BYTES) throw new Error("fileTooLarge");
            return hashFile(file, name);
          }
          if (debouncedText.length > MAX_TEXT_CHARS) throw new Error("textTooLarge");
          return hashText(debouncedText, name);
        };
        const entries = await Promise.all(
          ALGORITHMS.map(async (name) => [name, await compute(name)] as const),
        );
        settle(null, Object.fromEntries(entries) as Record<HashAlgorithm, string>);
      } catch (error) {
        const code = error instanceof Error && error.message === "fileTooLarge"
          ? "fileTooLarge" as HashErrorCode
          : error instanceof Error && error.message === "textTooLarge"
            ? "textTooLarge" as HashErrorCode
            : hashErrorCode(error);
        settle(code);
      }
    };

    void run();
  }, [debouncedText, file, source.kind]);

  const display = useCallback(
    (value?: string) => (value ? (uppercase ? value.toUpperCase() : value) : ""),
    [uppercase],
  );

  const primary = display(digests["SHA-256"]);
  const downloadContent = primary ? `SHA-256: ${primary}\n` : null;

  const handleCopy = useCallback(() => {
    if (!primary) return;
    void copy(primary).then((ok) => {
      if (!ok) showNotice(tw("hash-generator.copyUnavailable"));
    });
  }, [copy, primary, showNotice, tw]);

  useCopyShortcut(handleCopy);

  const errorMessage = errorCode
    ? errorCode === "unsupported"
      ? tw("hash-generator.errorUnsupported")
      : errorCode === "insecure"
        ? tw("hash-generator.errorInsecure")
        : errorCode === "textTooLarge"
          ? tw("hash-generator.errorTextTooLarge")
          : errorCode === "fileTooLarge"
            ? tw("hash-generator.errorFileTooLarge")
            : tw("hash-generator.errorFailed")
    : "";

  const verifyStatus = useMemo(() => {
    const needle = verify.trim().toLowerCase();
    if (!needle) return { text: tw("hash-generator.verifyPlaceholder"), tone: "neutral" as const };
    const match = ALGORITHMS.find((name) => digests[name]?.toLowerCase() === needle);
    return match
      ? { text: `✓ ${ALGORITHM_LABELS[match]}`, tone: "success" as const }
      : { text: `✕ ${tw("hash-generator.verifyNoMatch")}`, tone: "danger" as const };
  }, [digests, tw, verify]);

  const handleTextChange = (value: string) => {
    setFile(null);
    setSource({ kind: "text" });
    setText(value);
    resetCopied();
    clearNotice();
  };

  const handleFile = (candidate: File | undefined) => {
    if (!candidate) return;
    setErrorCode(null);
    clearNotice();
    resetCopied();

    if (candidate.size > MAX_FILE_BYTES) {
      setErrorCode("fileTooLarge");
      return;
    }

    setText("");
    setFile(candidate);
    setSource({ kind: "file", name: candidate.name, size: candidate.size });
  };

  const handlePaste = async () => {
    try {
      const clip = await navigator.clipboard.readText();
      if (!clip) {
        textRef.current?.focus();
        return;
      }
      handleTextChange(text ? `${text}\n${clip}` : clip);
      textRef.current?.focus();
    } catch {
      showNotice(tw("hash-generator.pasteUnavailable"));
      textRef.current?.focus();
    }
  };

  const handleSample = () => {
    handleTextChange(SAMPLE_TEXT);
    update({ algorithm: "SHA-256" });
    textRef.current?.focus();
  };

  const handleReset = () => {
    setFile(null);
    setSource({ kind: "text" });
    setText("");
    setDigests({});
    setErrorCode(null);
    setDragging(false);
    setVerify("");
    setUppercase(false);
    resetCopied();
    resetOptions();
    clearNotice();
    textRef.current?.focus();
  };

  const isFileSource = source.kind === "file" && file !== null;

  return (
    <ToolShell
      slug="hash-generator"
      title={tw("hash-generator.title")}
      icon="Fingerprint"
      sampleLabel={tw("hash-generator.trySample")}
      resetLabel={tw("hash-generator.reset")}
      onSample={handleSample}
      onReset={handleReset}
      ribbonNote={tw("hash-generator.ribbonNote")}
      notice={notice || undefined}
      input={
        <ToolPane
          id="hash-input-title"
          title={tw("hash-generator.inputTitle")}
          actions={
            <>
              <Button type="button" size="sm" variant="ghost" onClick={() => void handlePaste()}>
                <ClipboardPaste className="h-3.5 w-3.5" aria-hidden="true" />
                {tw("hash-generator.paste")}
              </Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => handleTextChange("")} disabled={!text && !file}>
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                {t("clear")}
              </Button>
            </>
          }
        >
          <div className="tp-tool-group tp-tool-group--flush">
            <SegmentedControl<HashAlgorithm>
              label={tw("hash-generator.algorithm")}
              value={algorithm}
              options={ALGORITHMS.map((value) => ({ value, label: ALGORITHM_LABELS[value] }))}
              onChange={(value) => update({ algorithm: value })}
            />
            {algorithm === "SHA-1" ? (
              <ToolBadge tone="warning">{tw("hash-generator.sha1Warning")}</ToolBadge>
            ) : null}
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="hash-text" className="tp-tool-label">
              {tw("hash-generator.textLabel")}
            </label>
            <textarea
              ref={textRef}
              id="hash-text"
              className="tp-tool-editor"
              value={text}
              onChange={(event) => handleTextChange(event.target.value)}
              placeholder={t("startTyping")}
              spellCheck={false}
              aria-invalid={Boolean(errorMessage)}
            />
          </div>

          <label
            className="tp-tool-drop"
            data-dragging={dragging ? "true" : undefined}
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => {
              event.preventDefault();
              setDragging(false);
              handleFile(event.dataTransfer.files[0]);
            }}
          >
            <FileUp className="h-5 w-5" aria-hidden="true" />
            <strong>{isFileSource ? file.name : tw("hash-generator.dropFile")}</strong>
            {isFileSource ? (
              <span>{`${formatBytes(file.size)} · ${tw("hash-generator.fileHint")}`}</span>
            ) : (
              <span className="tp-tool-drop-btn">{tw("hash-generator.chooseFile")}</span>
            )}
            <input
              id="hash-file"
              type="file"
              className="sr-only"
              onChange={(event) => handleFile(event.target.files?.[0])}
            />
          </label>

          {errorMessage ? (
            <p className="tp-tool-error" id="hash-error" role="alert">
              {errorMessage}
            </p>
          ) : null}
        </ToolPane>
      }
      result={
        <ToolPane
          id="hash-result-title"
          title={t("result")}
          result
          actions={
            <>
              <Button type="button" size="sm" variant="secondary" onClick={handleCopy} disabled={!primary}>
                {copied ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
                {copied ? t("copied") : t("copy")}
              </Button>
              <DownloadButton content={downloadContent} fileName={`hash-${algorithm.toLowerCase().replace("-", "")}.txt`} label={t("download")} />
            </>
          }
          footer={
            <div className="flex flex-wrap items-center gap-2">
              <ToolBadge tone="neutral">{hashing ? tw("hash-generator.hashing") : `${ALGORITHMS.length} digests`}</ToolBadge>
              {ALGORITHMS.map((name) => (
                <ToolBadge key={name} tone="neutral">{DIGEST_BITS[name]} bits</ToolBadge>
              ))}
            </div>
          }
        >
          <div className="tp-tool-group tp-tool-group--flush">
            <div className="tp-tool-inline-actions">
              <SegmentedControl<"lower" | "upper">
                label={t("result")}
                value={uppercase ? "upper" : "lower"}
                options={[
                  { value: "lower", label: "lowercase" },
                  { value: "upper", label: "UPPERCASE" },
                ]}
                onChange={(value) => setUppercase(value === "upper")}
              />
            </div>
          </div>

          <div className="tp-digest-table" role="table" aria-label={t("result")}>
            {ALGORITHMS.map((name) => {
              const value = display(digests[name]);
              return (
                <div className="tp-digest-row" role="row" key={name}>
                  <span className="tp-tool-label" role="cell">{ALGORITHM_LABELS[name]}</span>
                  <code dir="ltr" role="cell">{value || (hashing ? "…" : "—")}</code>
                  <CopyButton text={value} label={t("copy")} copiedLabel={t("copied")} />
                </div>
              );
            })}
          </div>

          <div className="tp-tool-group tp-tool-group--flush">
            <label htmlFor="hash-verify" className="tp-tool-label">
              {tw("hash-generator.verifyPlaceholder")}
            </label>
            <input
              id="hash-verify"
              className={selectClassName}
              dir="ltr"
              spellCheck={false}
              autoComplete="off"
              value={verify}
              onChange={(event) => setVerify(event.target.value)}
            />
            <ToolBadge tone={verifyStatus.tone}>{verifyStatus.text}</ToolBadge>
          </div>
        </ToolPane>
      }
    />
  );
}
