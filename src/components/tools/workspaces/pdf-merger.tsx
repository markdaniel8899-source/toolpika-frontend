"use client";

import { useEffect, useRef, useState, type DragEvent as ReactDragEvent } from "react";
import { useTranslations } from "next-intl";
import { ArrowDown, ArrowUp, FileText, GripVertical, X } from "lucide-react";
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
import {
  downloadBlob,
  formatBytes,
  loadPdf,
  readFileBytes,
} from "./pdf-studio-utils";

type Status = { tone: "info" | "success" | "error"; message: string } | null;
type QueueItem = { file: File; pageCount: number | null; size: number };

export default function PdfMerger() {
  const t = useTranslations("tools");
  const ui = useToolUi("pdf-merger");
  const chrome = usePdfUi();
  const pdfError = usePdfErrorMessage();

  const controller = usePdfSource({ forceMultiple: true });
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<Status>(null);
  const queueRef = useRef<QueueItem[]>([]);
  const removedRef = useRef<Set<File>>(new Set());
  const dragIndexRef = useRef<number | null>(null);

  useEffect(() => {
    let cancelled = false;

    const run = async () => {
      // Yield before touching state so the updates land outside the
      // synchronous effect body and React does not see a cascading render.
      await Promise.resolve();
      if (cancelled) return;

      // Drop the memory of files that are no longer in the source list, so a
      // long session does not keep every removed file alive.
      const present = new Set(controller.files);
      for (const file of Array.from(removedRef.current)) {
        if (!present.has(file)) removedRef.current.delete(file);
      }

      const live = controller.files.filter((file) => !removedRef.current.has(file));
      if (live.length === 0) {
        queueRef.current = [];
        setQueue([]);
        setLoading(false);
        return;
      }

      const current = queueRef.current.filter((item) => live.includes(item.file));
      const next: QueueItem[] = [...current];
      const fresh: File[] = [];
      for (const file of live) {
        if (next.some((item) => item.file === file)) continue;
        next.push({ file, pageCount: null, size: file.size });
        fresh.push(file);
      }
      queueRef.current = next;
      setQueue(next);

      if (fresh.length === 0) {
        setLoading(false);
        return;
      }

      setLoading(true);
      const counts = new Map<File, number>();
      for (const file of fresh) {
        try {
          const doc = await loadPdf(await readFileBytes(file));
          counts.set(file, doc.getPageCount());
        } catch {
          counts.set(file, -1);
        }
      }
      if (cancelled) return;
      const updated = queueRef.current.map((item) => {
        const value = counts.get(item.file);
        if (value === undefined) return item;
        return { ...item, pageCount: value < 0 ? null : value };
      });
      queueRef.current = updated;
      setQueue(updated);
      setLoading(false);
    };

    void run();
    return () => { cancelled = true; };
  }, [controller.files]);

  const totalPages = queue.reduce((sum, item) => sum + (item.pageCount ?? 0), 0);
  const totalSize = queue.reduce((sum, item) => sum + item.size, 0);
  const unreadable = queue.some((item) => item.pageCount === null);
  const canMerge = queue.length >= 2 && !loading && !unreadable && !busy;

  const move = (index: number, delta: number) => {
    setQueue((current) => {
      const target = index + delta;
      if (target < 0 || target >= current.length) return current;
      const next = [...current];
      [next[index], next[target]] = [next[target], next[index]];
      queueRef.current = next;
      return next;
    });
  };

  const remove = (file: File) => {
    removedRef.current.add(file);
    setQueue((current) => {
      const next = current.filter((item) => item.file !== file);
      queueRef.current = next;
      return next;
    });
  };

  const dropAt = (event: ReactDragEvent<HTMLDivElement>, index: number) => {
    event.preventDefault();
    event.stopPropagation();
    const from = dragIndexRef.current;
    dragIndexRef.current = null;
    if (from === null || from === index) return;
    setQueue((current) => {
      const next = [...current];
      const [moved] = next.splice(from, 1);
      if (!moved) return current;
      next.splice(index, 0, moved);
      queueRef.current = next;
      return next;
    });
  };

  const merge = async () => {
    if (!canMerge) return;
    setBusy(true);
    setStatus(null);
    try {
      const { PDFDocument } = await import("pdf-lib");
      const output = await PDFDocument.create();
      for (const item of queue) {
        const source = await loadPdf(await readFileBytes(item.file));
        const copied = await output.copyPages(source, source.getPageIndices());
        for (const page of copied) output.addPage(page);
      }
      const bytes = await output.save({ useObjectStreams: true });
      downloadBlob(new Blob([bytes.slice()], { type: "application/pdf" }), "merged.pdf");
      setStatus({ tone: "success", message: ui.t("success", { pages: totalPages }) });
    } catch (error) {
      setStatus({ tone: "error", message: pdfError(error) });
    } finally {
      setBusy(false);
    }
  };

  const reset = () => {
    controller.clear();
    removedRef.current = new Set();
    dragIndexRef.current = null;
    queueRef.current = [];
    setQueue([]);
    setLoading(false);
    setBusy(false);
    setStatus(null);
  };

  return (
    <PdfStudioShell
      slug="pdf-merger"
      title={t("pdf-merger.title")}
      icon="Layers"
      onSample={controller.loadSample}
      onReset={reset}
      input={
        <ToolPane id="pdf-merger-input-title" title={ui.t("paneTitle")}>
          <PdfInput controller={controller} />
          {queue.length === 0 ? (
            <PdfDropzone
              controller={controller}
              title={ui.t("dropTitle")}
              hint={ui.t("dropHint")}
            />
          ) : (
            <>
              <PdfMeta parts={[chrome.files(queue.length), chrome.pages(totalPages), formatBytes(totalSize)]} />
              <div className="tp-pdf-file-list">
                {queue.map((item, index) => (
                  <div
                    key={`${item.file.name}-${item.file.size}-${index}`}
                    className="tp-pdf-file-row"
                    draggable
                    onDragStart={(event) => {
                      dragIndexRef.current = index;
                      event.dataTransfer.effectAllowed = "move";
                      event.dataTransfer.setData("text/plain", String(index));
                    }}
                    onDragOver={(event) => event.preventDefault()}
                    onDrop={(event) => dropAt(event, index)}
                    onDragEnd={() => { dragIndexRef.current = null; }}
                  >
                    <span><GripVertical aria-hidden="true" /></span>
                    <div className="tp-pdf-file-copy">
                      <b>{index + 1}. {item.file.name}</b>
                      <small>
                        {item.pageCount === null
                          ? (loading ? chrome.reading : chrome.unreadable)
                          : chrome.pages(item.pageCount)}
                        {" · "}
                        {formatBytes(item.size)}
                      </small>
                    </div>
                    <div className="tp-pdf-file-actions">
                      <button
                        type="button"
                        aria-label={chrome.moveUp(item.file.name)}
                        disabled={index === 0}
                        onClick={() => move(index, -1)}
                      >
                        <ArrowUp aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        aria-label={chrome.moveDown(item.file.name)}
                        disabled={index === queue.length - 1}
                        onClick={() => move(index, 1)}
                      >
                        <ArrowDown aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        aria-label={chrome.removeFile(item.file.name)}
                        onClick={() => remove(item.file)}
                      >
                        <X aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              <div style={{ marginTop: 10 }}>
                <PdfSecondary onClick={() => controller.inputRef.current?.click()}>
                  <FileText aria-hidden="true" /> {ui.t("addMore")}
                </PdfSecondary>
              </div>
            </>
          )}
        </ToolPane>
      }
      controls={
        <PdfControlRail
          footer={
            <PdfDownload
              label={ui.t("action")}
              disabled={!canMerge}
              busy={busy}
              onClick={() => void merge()}
            />
          }
        >
          <PdfField label={ui.t("outputOrder")} hint={ui.t("outputOrderHint")}>
            <div className="tp-pdf-result-strip">
              <span>{ui.t("filesLabel")} <b>{queue.length}</b></span>
              <span>{ui.t("totalPagesLabel")} <b>{totalPages}</b></span>
              <span>{ui.t("totalSizeLabel")} <b>{formatBytes(totalSize)}</b></span>
            </div>
          </PdfField>
          {loading ? <PdfStatus message={ui.t("readingCounts")} /> : null}
          {unreadable && !loading ? (
            <PdfStatus tone="error" message={ui.t("unreadable")} />
          ) : null}
          {queue.length === 0 ? (
            <p className="tp-pdf-inline-note">{ui.t("needTwo")}</p>
          ) : null}
          {queue.length === 1 ? (
            <p className="tp-pdf-inline-note">{ui.t("needOneMore")}</p>
          ) : null}
          <PdfStatus message={status?.message ?? ""} tone={status?.tone ?? "info"} />
        </PdfControlRail>
      }
    />
  );
}
