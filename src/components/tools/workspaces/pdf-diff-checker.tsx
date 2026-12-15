"use client";

import { useCallback, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { FileText, GitCompareArrows } from "lucide-react";
import { ToolPane } from "../workspace-ui";
import { usePdfErrorMessage, useToolUi } from "./pdf-i18n";
import {
  PdfControlRail,
  PdfDownload,
  PdfDropzone,
  PdfInput,
  PdfMeta,
  PdfStatus,
  PdfStudioShell,
  usePdfSource,
} from "./pdf-studio-ui";
import {
  downloadBlob,
  extractPdfText,
  formatBytes,
  readFileBytes,
} from "./pdf-studio-utils";
import {
  describeScore,
  diffLines,
  similarityScore,
  summarise,
  toLines,
  type DiffLine,
} from "./pdf-diff-checker.logic";

type Status = { tone: "info" | "success" | "error"; message: string };

export default function PdfDiffChecker() {
  const t = useTranslations("tools");
  const ui = useToolUi("pdf-diff-checker");
  const pdfError = usePdfErrorMessage();

  const original = usePdfSource();
  const revised = usePdfSource();

  const [leftPages, setLeftPages] = useState<string[]>([]);
  const [rightPages, setRightPages] = useState<string[]>([]);
  const [diff, setDiff] = useState<DiffLine[]>([]);
  const [score, setScore] = useState(0);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<Status | null>(null);

  const summary = useMemo(() => summarise(diff), [diff]);

  /** Reads the text of every page of a document. */
  const readPages = useCallback(async (file: File | null): Promise<string[]> => {
    if (!file) return [];
    const bytes = await readFileBytes(file);
    return extractPdfText(bytes);
  }, []);

  const compare = async () => {
    if (!original.file || !revised.file) return;
    setBusy(true);
    setStatus(null);
    try {
      const [left, right] = await Promise.all([readPages(original.file), readPages(revised.file)]);
      setLeftPages(left);
      setRightPages(right);
      const leftText = left.join("\n");
      const rightText = right.join("\n");
      const result = diffLines(toLines(leftText), toLines(rightText));
      setDiff(result);
      setScore(similarityScore(leftText, rightText));
      setStatus({ tone: "success", message: ui.t("success") });
    } catch (error) {
      setStatus({ tone: "error", message: pdfError(error) });
    } finally {
      setBusy(false);
    }
  };

  const reset = () => {
    original.clear();
    revised.clear();
    setLeftPages([]);
    setRightPages([]);
    setDiff([]);
    setScore(0);
    setStatus(null);
  };

  const exportReport = () => {
    if (diff.length === 0) return;
    const lines = [
      `Similarity: ${score}%`,
      `Added: ${summary.added}`,
      `Removed: ${summary.removed}`,
      `Unchanged: ${summary.unchanged}`,
      "",
      ...diff.map((line) => `${line.kind === "added" ? "+ " : line.kind === "removed" ? "- " : "  "}${line.text}`),
    ];
    downloadBlob(new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" }), "pdf-diff.txt");
  };

  const hasBoth = Boolean(original.file && revised.file);

  return (
    <PdfStudioShell
      slug="pdf-diff-checker"
      title={t("pdf-diff-checker.title")}
      icon="Diff"
      onSample={() => void original.loadSample()}
      onReset={reset}
      input={
        <ToolPane id="pdf-diff-checker-input-title" title={ui.t("paneTitle")}>
          <div
            className={
              !hasBoth && (original.file || revised.file) ? "tp-diff-waiting" : undefined
            }
            style={{ display: "grid", gap: 14 }}
          >
            <div>
              <span className="tp-tool-label">{ui.t("originalLabel")}</span>
              <PdfInput controller={original} />
              {!original.file ? (
                <PdfDropzone controller={original} title={ui.t("dropTitle")} hint={ui.t("dropHint")} />
              ) : (
                <PdfMeta parts={[original.file.name, formatBytes(original.file.size)]} />
              )}
            </div>

            <div>
              <span className="tp-tool-label">{ui.t("revisedLabel")}</span>
              <PdfInput controller={revised} />
              {!revised.file ? (
                <PdfDropzone controller={revised} title={ui.t("dropTitle")} hint={ui.t("dropHint")} />
              ) : (
                <PdfMeta parts={[revised.file.name, formatBytes(revised.file.size)]} />
              )}
            </div>

            {hasBoth ? (
              <div className="tp-pdf-result-strip">
                <span>{ui.t("scoreLabel")}: <b>{score}%</b></span>
                <span>{ui.t("addedLabel")}: {summary.added}</span>
                <span>{ui.t("removedLabel")}: {summary.removed}</span>
                <span>{ui.t("sameLabel")}: {summary.unchanged}</span>
              </div>
            ) : null}

            {diff.length > 0 ? (
              <>
              <div className="tp-diff-legend">
                <span className="tp-diff-added">+ {ui.t("addedLabel")}</span>
                <span className="tp-diff-removed">- {ui.t("removedLabel")}</span>
                <span>{ui.t("sameLabel")}</span>
              </div>
              <div
                style={{
                  maxHeight: 420,
                  overflow: "auto",
                  border: "1px solid var(--border)",
                  borderRadius: 10,
                  padding: 10,
                  background: "var(--bg)",
                  font: "12px/1.7 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
                }}
              >
                {diff.map((line, index) => (
                  <div
                    key={index}
                    style={{
                      padding: "1px 6px",
                      borderRadius: 4,
                      whiteSpace: "pre-wrap",
                      color:
                        line.kind === "added"
                          ? "var(--success)"
                          : line.kind === "removed"
                            ? "var(--danger)"
                            : "var(--muted)",
                      background:
                        line.kind === "added"
                          ? "color-mix(in srgb, var(--success) 12%, transparent)"
                          : line.kind === "removed"
                            ? "color-mix(in srgb, var(--danger) 12%, transparent)"
                            : "transparent",
                    }}
                  >
                    {line.kind === "added" ? "+ " : line.kind === "removed" ? "- " : "  "}
                    {line.text}
                  </div>
                ))}
              </div>
              </>
            ) : null}

            <PdfStatus message={status?.message ?? ""} tone={status?.tone} />
          </div>
        </ToolPane>
      }
      controls={
        <PdfControlRail
          footer={
            <PdfDownload
              label={ui.t("action")}
              disabled={!hasBoth}
              busy={busy}
              onClick={() => void compare()}
            />
          }
        >
          <p className="tp-pdf-hint">{describeScore(score)}</p>
          <div className="tp-pdf-result-strip">
            <FileText style={{ width: 14, height: 14 }} />
            <span>{ui.t("pagesLabel", { count: leftPages.length })}</span>
            <span>{ui.t("revisedPagesLabel", { count: rightPages.length })}</span>
          </div>
          <button
            type="button"
            className="tp-pdf-secondary"
            onClick={exportReport}
            disabled={diff.length === 0}
          >
            <GitCompareArrows style={{ width: 13, height: 13 }} />
            {ui.t("exportLabel")}
          </button>
          <p className="tp-pdf-hint">{ui.t("methodNote")}</p>
        </PdfControlRail>
      }
    />
  );
}
