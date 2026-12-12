"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Check, Clipboard } from "lucide-react";
import { ToolPane } from "../workspace-ui";
import { usePdfErrorMessage, usePdfUi, useToolUi } from "./pdf-i18n";
import {
  PdfControlRail,
  PdfDownload,
  PdfDropzone,
  PdfField,
  PdfInput,
  PdfMeta,
  PdfSecondary,
  PdfStatus,
  PdfStudioShell,
  usePdfSource,
} from "./pdf-studio-ui";
import { downloadBlob, extractPdfText, readFileBytes } from "./pdf-studio-utils";

type Notice = { tone: "info" | "success" | "error"; message: string };

function countMatches(text: string, needle: string): number {
  if (!needle) return 0;
  const haystack = text.toLowerCase();
  const term = needle.toLowerCase();
  let count = 0;
  let position = haystack.indexOf(term);
  while (position >= 0) {
    count += 1;
    position = haystack.indexOf(term, position + term.length);
  }
  return count;
}

function highlightLine(line: string, needle: string): ReactNode {
  if (!needle) return line;
  const haystack = line.toLowerCase();
  const term = needle.toLowerCase();
  const parts: ReactNode[] = [];
  let cursor = 0;
  let found = haystack.indexOf(term);
  while (found >= 0) {
    if (found > cursor) parts.push(line.slice(cursor, found));
    parts.push(<mark key={found}>{line.slice(found, found + needle.length)}</mark>);
    cursor = found + needle.length;
    found = haystack.indexOf(term, cursor);
  }
  if (cursor < line.length) parts.push(line.slice(cursor));
  return parts;
}

export default function PdfTextExtractor() {
  const t = useTranslations("tools");
  const ui = useToolUi("pdf-text-extractor");
  const chrome = usePdfUi();
  const pdfError = usePdfErrorMessage();

  const controller = usePdfSource();

  const [pages, setPages] = useState<string[] | null>(null);
  const [query, setQuery] = useState("");
  const [copied, setCopied] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let cancelled = false;
    const file = controller.file;

    const load = async () => {
      // Yield before touching state so the updates land outside the
      // synchronous effect body and React does not see a cascading render.
      await Promise.resolve();
      if (cancelled) return;
      if (!file) {
        setPages(null);
        setCopied(false);
        setNotice(null);
        return;
      }

      setPages(null);
      setCopied(false);
      setNotice(null);

      const bytes = await readFileBytes(file);
      const extracted = await extractPdfText(bytes);
      if (!cancelled) setPages(extracted);
    };

    void load().catch((error: unknown) => {
      if (!cancelled) setNotice({ tone: "error", message: pdfError(error) });
    });
    return () => { cancelled = true; };
  }, [controller.file, pdfError]);

  useEffect(() => () => {
    if (timerRef.current) clearTimeout(timerRef.current);
  }, []);

  const marker = ui.t("pageMarker");
  const text = useMemo(
    () => pages
      ? pages
        .map((page, index) => `${ui.t("pageMarkerPattern", { page: index + 1 })}\n${page}`)
        .join("\n\n")
      : "",
    [pages, ui],
  );
  const wordCount = text ? text.trim().split(/\s+/u).filter(Boolean).length : 0;
  const charCount = text.length;
  const needle = query.trim();
  const matches = countMatches(text, needle);

  const copyAll = useCallback(async () => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setCopied(false), 1800);
    } catch {
      setNotice({ tone: "error", message: ui.t("errorClipboard") });
    }
  }, [text, ui]);

  const handleDownload = () => {
    if (!text) return;
    downloadBlob(new Blob([text], { type: "text/plain;charset=utf-8" }), "extracted-text.txt");
  };

  const reset = () => {
    setPages(null);
    setQuery("");
    setCopied(false);
    setNotice(null);
    if (timerRef.current) clearTimeout(timerRef.current);
    controller.clear();
  };

  const lines = text ? text.split("\n") : [];

  return (
    <PdfStudioShell
      slug="pdf-text-extractor"
      title={t("pdf-text-extractor.title")}
      icon="ScanText"
      onSample={() => void controller.loadSample()}
      onReset={reset}
      input={
        <ToolPane id="pdf-text-extractor-input-title" title={ui.t("paneTitle")}>
          <PdfInput controller={controller} />
          {!controller.file ? (
            <PdfDropzone
              controller={controller}
              title={ui.t("dropTitle")}
              hint={ui.t("dropHint")}
            />
          ) : (
            <>
              <PdfMeta parts={[
                chrome.pages(pages?.length ?? 0),
                chrome.words(wordCount),
                chrome.characters(charCount),
              ]} />
              <div className="tp-pdf-text-output" role="region" aria-label={ui.t("outputAria")}>
                {pages === null ? (
                  <span style={{ color: "var(--muted)" }}>{ui.t("extracting")}</span>
                ) : lines.length === 0 ? (
                  <span style={{ color: "var(--muted)" }}>{ui.t("noText")}</span>
                ) : (
                  lines.map((line, index) => (
                    <span key={index}>
                      {index > 0 ? "\n" : null}
                      {highlightLine(line, needle)}
                    </span>
                  ))
                )}
              </div>
            </>
          )}
        </ToolPane>
      }
      controls={
        <PdfControlRail
          footer={
            <div className="flex flex-col gap-2">
              <PdfSecondary disabled={!text} onClick={() => void copyAll()}>
                {copied ? <Check style={{ width: 13, height: 13 }} /> : <Clipboard style={{ width: 13, height: 13 }} />}
                {copied ? ui.t("copied") : ui.t("copyAll")}
              </PdfSecondary>
              <PdfDownload label={ui.t("downloadTxt")} disabled={!text} onClick={handleDownload} />
            </div>
          }
        >
          <PdfField
            label={ui.t("findLabel")}
            hint={ui.t("findHint")}
          >
            <input
              type="text"
              value={query}
              placeholder={ui.t("findPlaceholder")}
              onChange={(event) => setQuery(event.target.value)}
            />
          </PdfField>
          {needle ? (
            <p className="tp-pdf-inline-note">
              {ui.t("matches", { count: matches, term: needle })}
            </p>
          ) : null}
          <p className="tp-pdf-inline-note">
            {ui.t("pageMarkerNote", { marker })}
          </p>
          <PdfStatus message={notice?.message ?? ""} tone={notice?.tone ?? "info"} />
        </PdfControlRail>
      }
    />
  );
}
