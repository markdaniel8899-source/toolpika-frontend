"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Upload } from "lucide-react";
import {
  CopyButton,
  ToolBadge,
  ToolPane,
  ToolShell,
  selectClassName,
} from "@/components/tools/workspace-ui";
import {
  MAX_FILE_BYTES,
  MAX_TEXT_CHARS,
  formatBytes,
  hashErrorCode,
  hashFile,
  hashText,
  type HashAlgorithm,
  type HashErrorCode,
} from "./hash-generator.logic";

type Source = "text" | "file";
const ALGORITHMS: HashAlgorithm[] = ["SHA-1", "SHA-256", "SHA-384", "SHA-512"];
const SAMPLE_TEXT = "toolpika";
const INITIAL_TEXT = "";

export default function HashGenerator() {
  const t = useTranslations("toolUi");
  const tw = useTranslations("tools");
  const [source, setSource] = useState<Source>("text");
  const [text, setText] = useState(INITIAL_TEXT);
  const [file, setFile] = useState<File | null>(null);
  const [uppercase, setUppercase] = useState(false);
  const [digests, setDigests] = useState<Partial<Record<HashAlgorithm, string>>>({});
  const [errorCode, setErrorCode] = useState<HashErrorCode | null>(null);
  const [busy, setBusy] = useState(false);
  const [verify, setVerify] = useState("");
  const [dragging, setDragging] = useState(false);
  const requestRef = useRef(0);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const id = ++requestRef.current;
    const run = async () => {
      setBusy(true);
      setDigests({});
      setErrorCode(null);
      try {
        const entries = await Promise.all(ALGORITHMS.map(async (name) => {
          const value = source === "file"
            ? await hashFile(file as File, name)
            : await hashText(text, name);
          return [name, value] as const;
        }));
        if (requestRef.current !== id) return;
        setDigests(Object.fromEntries(entries) as Record<HashAlgorithm, string>);
      } catch (error) {
        if (requestRef.current !== id) return;
        setErrorCode(hashErrorCode(error));
      } finally {
        if (requestRef.current === id) setBusy(false);
      }
    };
    if (source === "file" && !file) return;
    if (source === "text" && !text) return;
    void run();
    return () => { requestRef.current += 1; };
  }, [source, text, file]);

  const handleFile = (candidate: File | undefined) => {
    if (!candidate) return;
    if (candidate.size > MAX_FILE_BYTES) {
      setErrorCode("fileTooLarge");
      return;
    }
    setErrorCode(null);
    setFile(candidate);
    setSource("file");
  };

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
      ? { text: `${tw("hash-generator.matchPrefix")} ${match}`, tone: "success" as const }
      : { text: tw("hash-generator.verifyNoMatch"), tone: "danger" as const };
  }, [digests, tw, verify]);

  const saved = useMemo(() => Object.entries(digests).map(([name, value]) => ({
    name: name as HashAlgorithm,
    value: uppercase ? (value ?? "").toUpperCase() : (value ?? ""),
  })), [digests, uppercase]);

  const handleSample = () => {
    setSource("text");
    setText(SAMPLE_TEXT);
    setFile(null);
  };

  const handleReset = () => {
    setSource("text");
    setText(INITIAL_TEXT);
    setFile(null);
    setUppercase(false);
    setVerify("");
    setDigests({});
    setErrorCode(null);
  };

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
      notice={errorMessage || undefined}
      noticeTone="danger"
      bodyClassName="tp-image-body--5-7"
      input={
        <ToolPane id="hash-input-title" title={tw("hash-generator.inputTitle")}>
          <div className="tp-tool-segment" role="tablist" aria-label={tw("hash-generator.inputTitle")}>
            {([
              { value: "text" as const, label: tw("hash-generator.textSource") },
              { value: "file" as const, label: tw("hash-generator.fileSource") },
            ]).map((item) => (
              <button key={item.value} type="button" role="tab" aria-selected={source === item.value} onClick={() => { setSource(item.value); if (item.value === "file" && !file) setDigests({}); }}>
                {item.label}
              </button>
            ))}
          </div>

          {source === "text" ? (
            <div className="tp-tool-group tp-tool-group--flush">
              <span className="tp-tool-label">{tw("hash-generator.textInput")}</span>
              <textarea
                className="tp-tool-editor"
                value={text}
                onChange={(event) => setText(event.target.value.slice(0, MAX_TEXT_CHARS))}
                spellCheck={false}
                dir="ltr"
                aria-label={tw("hash-generator.textLabel")}
              />
            </div>
          ) : (
            <div className="tp-tool-group tp-tool-group--flush">
              <span className="tp-tool-label">{tw("hash-generator.fileInput")}</span>
              <label
                className="tp-tool-drop"
                data-dragging={dragging ? "true" : undefined}
                onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
                onDragLeave={() => setDragging(false)}
                onDrop={(event) => { event.preventDefault(); setDragging(false); handleFile(event.dataTransfer.files[0]); }}
              >
                <Upload aria-hidden="true" />
                <strong>{tw("hash-generator.dropFile")}</strong>
                <span>{file ? `${file.name} · ${formatBytes(file.size)}` : tw("hash-generator.fileHint")}</span>
                <span className="tp-tool-drop-btn">{tw("hash-generator.chooseFile")}</span>
                <input ref={fileRef} id="hash-file" type="file" className="sr-only" onChange={(event) => handleFile(event.target.files?.[0])} />
              </label>
            </div>
          )}

          <p className="tp-tool-label" style={{ marginTop: 16 }}>{tw("hash-generator.outputCase")}</p>
          <div className="tp-image-pills">
            {([
              { value: false, label: "lowercase" },
              { value: true, label: "UPPERCASE" },
            ]).map((item) => (
              <button key={String(item.value)} type="button" className="tp-image-pill" aria-pressed={uppercase === item.value} onClick={() => setUppercase(item.value)}>
                {item.label}
              </button>
            ))}
          </div>
        </ToolPane>
      }
      result={
        <ToolPane
          id="hash-result-title"
          title={tw("hash-generator.liveDigests")}
          actions={
            <ToolBadge tone={busy ? "accent" : "neutral"}>
              {busy ? tw("hash-generator.hashing") : source === "file" ? tw("hash-generator.fileSource") : tw("hash-generator.textSource")}
            </ToolBadge>
          }
        >
          <div className="tp-digest-table" aria-live="polite">
            {saved.map((row) => (
              <div className="tp-digest-row" key={row.name}>
                <span>{row.name}</span>
                <code dir="ltr">{row.value || "—"}</code>
                <CopyButton text={row.value} label={t("copy")} copiedLabel={t("copied")} />
              </div>
            ))}
          </div>

          <p className="tp-tool-label" style={{ marginTop: 16 }}>{tw("hash-generator.verifyCompare")}</p>
          <div className="relative">
            <input
              className={`${selectClassName} pr-32`}
              dir="ltr"
              spellCheck={false}
              value={verify}
              onChange={(event) => setVerify(event.target.value)}
              placeholder={tw("hash-generator.verifyPlaceholder")}
            />
            <span className="absolute right-2 top-1/2 -translate-y-1/2">
              <ToolBadge tone={verifyStatus.tone}>{verifyStatus.text}</ToolBadge>
            </span>
          </div>
          <p className="tp-tool-hint">{tw("hash-generator.note")}</p>
        </ToolPane>
      }
    />
  );
}
