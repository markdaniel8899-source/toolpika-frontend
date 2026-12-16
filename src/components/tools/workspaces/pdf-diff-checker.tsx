"use client";

import { useCallback, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Download, FileText, Replace } from "lucide-react";
import { ToolPane } from "../workspace-ui";
import { usePdfErrorMessage, useToolUi } from "./pdf-i18n";
import {
  PdfDownload,
  PdfDropzone,
  PdfInput,
  PdfLoadingBar,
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
  diffLines,
  similarityScore,
  summarise,
  toLines,
  type DiffLine,
} from "./pdf-diff-checker.logic";

type Status = { tone: "info" | "success" | "error"; message: string };
type Filter = "all" | "changes";

function DocumentSlot({
  label,
  fileName,
  fileSize,
  pages,
  controller,
  dropTitle,
  dropHint,
  replaceLabel,
}: {
  label: string;
  fileName?: string;
  fileSize?: number;
  pages?: number;
  controller: ReturnType<typeof usePdfSource>;
  dropTitle: string;
  dropHint: string;
  replaceLabel: string;
}) {
  return (
    <div className="tp-diff-slot">
      <span className="tp-tool-label">{label}</span>
      <PdfInput controller={controller} />
      {!controller.file ? (
        <PdfDropzone controller={controller} title={dropTitle} hint={dropHint} />
      ) : (
        <div className="tp-diff-file-card">
          <span className="tp-diff-file-icon" aria-hidden="true"><FileText className="h-5 w-5" /></span>
          <div className="tp-diff-file-copy">
            <strong>{fileName}</strong>
            <span>
              {pages ?? 0} pages · {formatBytes(fileSize ?? 0)}
            </span>
          </div>
          <button type="button" className="tp-diff-replace" onClick={() => controller.clear()}>
            <Replace className="h-3.5 w-3.5" aria-hidden="true" />
            {replaceLabel}
          </button>
        </div>
      )}
    </div>
  );
}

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
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState<Status | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [ignoreWhitespace, setIgnoreWhitespace] = useState(true);
  const [caseInsensitive, setCaseInsensitive] = useState(false);

  const summary = useMemo(() => summarise(diff), [diff]);
  const hasBoth = Boolean(original.file && revised.file);

  const readPages = useCallback(async (file: File | null): Promise<string[]> => {
    if (!file) return [];
    const bytes = await readFileBytes(file);
    return extractPdfText(bytes);
  }, []);

  const compare = async () => {
    if (!original.file || !revised.file) return;
    setBusy(true);
    setProgress(4);
    setStatus(null);
    try {
      setProgress(18);
      const [left, right] = await Promise.all([readPages(original.file), readPages(revised.file)]);
      setLeftPages(left);
      setProgress(52);
      const normalize = (text: string) => {
        const value = caseInsensitive ? text.toLowerCase() : text;
        return ignoreWhitespace ? value.replace(/\s+/gu, " ").trim() : value;
      };
      const leftText = normalize(left.join("\n"));
      const rightText = normalize(right.join("\n"));
      setProgress(74);
      const result = diffLines(toLines(leftText), toLines(rightText));
      setDiff(result);
      setScore(similarityScore(leftText, rightText));
      setProgress(100);
      setStatus({ tone: "success", message: ui.t("success") });
    } catch (error) {
      setStatus({ tone: "error", message: pdfError(error) });
    } finally {
      setBusy(false);
      window.setTimeout(() => setProgress(0), 600);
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
    setFilter("all");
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

  const visible = filter === "changes" ? diff.filter((line) => line.kind !== "same") : diff;

  return (
    <PdfStudioShell
      slug="pdf-diff-checker"
      title={t("pdf-diff-checker.title")}
      icon="Diff"
      bodyClassName="tp-diff-body"
      onSample={() => void original.loadSample()}
      onReset={reset}
      input={
        <ToolPane id="pdf-diff-checker-input-title" title={ui.t("paneTitle")}>
          <div className="flex flex-col gap-3">
            <DocumentSlot
              label={ui.t("originalLabel")}
              fileName={original.file?.name}
              fileSize={original.file?.size}
              pages={leftPages.length}
              controller={original}
              dropTitle={ui.t("dropTitle")}
              dropHint={ui.t("dropHint")}
              replaceLabel={ui.t("replaceLabel")}
            />
            <DocumentSlot
              label={ui.t("revisedLabel")}
              fileName={revised.file?.name}
              fileSize={revised.file?.size}
              pages={rightPages.length}
              controller={revised}
              dropTitle={ui.t("dropTitle")}
              dropHint={ui.t("dropHint")}
              replaceLabel={ui.t("replaceLabel")}
            />

            {busy ? (
              <PdfLoadingBar
                progress={progress}
                label={ui.t("progress", { done: Math.max(1, Math.round(progress / 6)), total: Math.max(1, Math.round(progress / 6)) })}
              />
            ) : null}

            {diff.length > 0 ? (
              <>
                <div className="tp-diff-summary">
                  <span className="tp-diff-score">
                    {ui.t("scoreLabel")} <strong>{score}%</strong>
                  </span>
                  <span className="tp-diff-add">+ {summary.added} {ui.t("addedLabel")}</span>
                  <span className="tp-diff-remove">- {summary.removed} {ui.t("removedLabel")}</span>
                  <div className="tp-diff-filter" role="tablist" aria-label={ui.t("filterLabel")}>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={filter === "all"}
                      onClick={() => setFilter("all")}
                    >
                      {ui.t("allLinesLabel")}
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={filter === "changes"}
                      onClick={() => setFilter("changes")}
                    >
                      {ui.t("changesOnlyLabel")}
                    </button>
                  </div>
                </div>

                <div className="tp-diff-viewer scrollbar-thin" aria-label={ui.t("resultLabel")}>
                  {visible.map((line, index) => (
                    <div
                      key={index}
                      className={`tp-diff-line tp-diff-line--${line.kind}`}
                    >
                      <span className="tp-diff-line-no">{index + 1}</span>
                      <span className="tp-diff-line-sign">
                        {line.kind === "added" ? "+" : line.kind === "removed" ? "-" : " "}
                      </span>
                      <span className="tp-diff-line-text">{line.text}</span>
                    </div>
                  ))}
                  {visible.length === 0 ? (
                    <p className="tp-tool-hint">{ui.t("noChangesLabel")}</p>
                  ) : null}
                </div>
              </>
            ) : null}

            <PdfStatus message={status?.message ?? ""} tone={status?.tone} />
          </div>
        </ToolPane>
      }
      controls={
        <ToolPane id="pdf-diff-checker-controls-title" title={ui.t("settingsLabel")} result>
          <div className="flex flex-col gap-3">
            <label className="tp-tool-check" htmlFor="diff-whitespace">
              <input
                id="diff-whitespace"
                type="checkbox"
                checked={ignoreWhitespace}
                onChange={(event) => setIgnoreWhitespace(event.target.checked)}
              />
              <span>{ui.t("ignoreWhitespaceLabel")}</span>
            </label>
            <label className="tp-tool-check" htmlFor="diff-case">
              <input
                id="diff-case"
                type="checkbox"
                checked={caseInsensitive}
                onChange={(event) => setCaseInsensitive(event.target.checked)}
              />
              <span>{ui.t("caseInsensitiveLabel")}</span>
            </label>
            <div className="tp-pdf-result-strip">
              <FileText style={{ width: 14, height: 14 }} />
              <span>{ui.t("pagesLabel", { count: leftPages.length })}</span>
              <span>{ui.t("revisedPagesLabel", { count: rightPages.length })}</span>
            </div>
            <PdfDownload
              label={ui.t("compareLabel")}
              disabled={!hasBoth}
              busy={busy}
              onClick={() => void compare()}
            />
            <button
              type="button"
              className="tp-pdf-secondary"
              onClick={exportReport}
              disabled={diff.length === 0}
            >
              <Download style={{ width: 13, height: 13 }} />
              {ui.t("exportLabel")}
            </button>
          </div>
        </ToolPane>
      }
    />
  );
}
