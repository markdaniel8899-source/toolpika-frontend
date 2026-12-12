"use client";
/* eslint-disable @next/next/no-img-element */

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type DragEvent as ReactDragEvent,
} from "react";
import { useTranslations } from "next-intl";
import { ArrowLeft, ArrowRight, GripVertical, Plus, Trash2, Undo2 } from "lucide-react";
import { ToolPane } from "../workspace-ui";
import { usePdfErrorMessage, useToolUi } from "./pdf-i18n";
import {
  PdfControlRail,
  PdfDownload,
  PdfDropzone,
  PdfInput,
  PdfDocumentPreview,
  PdfStatus,
  PdfStudioShell,
  usePdfSource,
} from "./pdf-studio-ui";
import {
  downloadBlob,
  getPdfPageCount,
  loadPdf,
  readFileBytes,
  renderPdfThumbnails,
} from "./pdf-studio-utils";

type Notice = { tone: "info" | "success" | "error"; message: string };
type PageSize = { width: number; height: number };
type PageEntry = { id: string; source: number | null };

const A4: PageSize = { width: 595.28, height: 841.89 };

function nearestSize(entries: PageEntry[], index: number, sizes: PageSize[]): PageSize {
  for (let step = 1; step < entries.length; step += 1) {
    for (const candidate of [index - step, index + step]) {
      const source = entries[candidate]?.source;
      if (source && sizes[source - 1]) return sizes[source - 1];
    }
  }
  return A4;
}

export default function PdfDeleteReorder() {
  const t = useTranslations("tools");
  const ui = useToolUi("pdf-delete-reorder");
  const pdfError = usePdfErrorMessage();

  const controller = usePdfSource();

  const [bytes, setBytes] = useState<Uint8Array | null>(null);
  const [sizes, setSizes] = useState<PageSize[]>([]);
  const [thumbs, setThumbs] = useState<string[]>([]);
  const [entries, setEntries] = useState<PageEntry[]>([]);
  const [history, setHistory] = useState<PageEntry[][]>([]);
  const [draggingIndex, setDraggingIndex] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);

  const blankIdRef = useRef(0);

  useEffect(() => {
    let cancelled = false;
    const file = controller.file;

    const load = async () => {
      // Yield before touching state so the updates land outside the
      // synchronous effect body and React does not see a cascading render.
      await Promise.resolve();
      if (cancelled) return;
      if (!file) {
        setBytes(null);
        setSizes([]);
        setThumbs([]);
        setEntries([]);
        setHistory([]);
        setDraggingIndex(null);
        setNotice(null);
        return;
      }

      setBytes(null);
      setSizes([]);
      setThumbs([]);
      setEntries([]);
      setHistory([]);
      setNotice(null);

      const data = await readFileBytes(file);
      const count = await getPdfPageCount(data);
      const doc = await loadPdf(data);
      const measured = Array.from({ length: count }, (_, index) => {
        const page = doc.getPage(index);
        return {
          width: Math.max(1, page?.getWidth() ?? A4.width),
          height: Math.max(1, page?.getHeight() ?? A4.height),
        };
      });
      if (cancelled) return;

      setBytes(data);
      setSizes(measured);
      setEntries(measured.map((_, index) => ({ id: `page-${index + 1}`, source: index + 1 })));

      // One pdf.js session for every thumbnail, not one per page.
      const rendered = await renderPdfThumbnails(data, count);
      if (!cancelled) setThumbs(rendered);
    };

    void load().catch((error: unknown) => {
      if (!cancelled) setNotice({ tone: "error", message: pdfError(error) });
    });
    return () => { cancelled = true; };
  }, [controller.file, pdfError]);

  const commit = useCallback((next: PageEntry[]) => {
    setHistory((current) => [...current.slice(-19), entries]);
    setEntries(next);
  }, [entries]);

  const move = useCallback((index: number, delta: number) => {
    const target = index + delta;
    if (target < 0 || target >= entries.length) return;
    const next = [...entries];
    [next[index], next[target]] = [next[target], next[index]];
    commit(next);
  }, [entries, commit]);

  const remove = useCallback((index: number) => {
    commit(entries.filter((_, position) => position !== index));
  }, [entries, commit]);

  const insertBlank = useCallback((position: number) => {
    blankIdRef.current += 1;
    const next = [...entries];
    next.splice(position, 0, { id: `blank-${blankIdRef.current}`, source: null });
    commit(next);
  }, [entries, commit]);

  const undo = useCallback(() => {
    const previous = history[history.length - 1];
    if (!previous) return;
    setHistory(history.slice(0, -1));
    setEntries(previous);
  }, [history]);

  const onDragStart = (event: ReactDragEvent<HTMLDivElement>, index: number) => {
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", String(index));
    setDraggingIndex(index);
  };

  const onDragOver = (event: ReactDragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
  };

  const onDrop = (event: ReactDragEvent<HTMLDivElement>, index: number) => {
    event.preventDefault();
    const from = Number(event.dataTransfer.getData("text/plain"));
    setDraggingIndex(null);
    if (!Number.isInteger(from) || from < 0 || from >= entries.length || from === index) return;
    const next = [...entries];
    const [moved] = next.splice(from, 1);
    next.splice(index, 0, moved);
    commit(next);
  };

  const handleDownload = async () => {
    if (!bytes || entries.length === 0 || busy) return;
    setBusy(true);
    setNotice(null);
    try {
      const { PDFDocument } = await import("pdf-lib");
      const source = await loadPdf(bytes);
      const output = await PDFDocument.create();

      for (let index = 0; index < entries.length; index += 1) {
        const entry = entries[index];
        if (entry.source === null) {
          const size = nearestSize(entries, index, sizes);
          output.addPage([size.width, size.height]);
        } else {
          const [copied] = await output.copyPages(source, [entry.source - 1]);
          output.addPage(copied);
        }
      }

      const saved = await output.save({ useObjectStreams: true });
      downloadBlob(new Blob([saved.slice()], { type: "application/pdf" }), "organized.pdf");
      setNotice({ tone: "success", message: ui.t("success", { count: entries.length }) });
    } catch (error) {
      setNotice({ tone: "error", message: pdfError(error) });
    } finally {
      setBusy(false);
    }
  };

  const reset = () => {
    setBytes(null);
    setSizes([]);
    setThumbs([]);
    setEntries([]);
    setHistory([]);
    setDraggingIndex(null);
    setBusy(false);
    setNotice(null);
    controller.clear();
  };

  const loading = Boolean(bytes) && thumbs.length < sizes.length;

  return (
    <PdfStudioShell
      slug="pdf-delete-reorder"
      title={t("pdf-delete-reorder.title")}
      icon="Layers"
      onSample={() => void controller.loadSample()}
      onReset={reset}
      input={
        <ToolPane id="pdf-delete-reorder-input-title" title={ui.t("paneTitle")}>
          <PdfInput controller={controller} />
          {!controller.file ? (
            <PdfDropzone
              controller={controller}
              title={ui.t("dropTitle")}
              hint={ui.t("dropHint")}
            />
          ) : (
            <>
              <PdfDocumentPreview file={controller.file} pageCount={entries.length} onReplace={() => controller.inputRef.current?.click()} />
              <div className="tp-pdf-grid">
                {entries.map((entry, index) => (
                  <div
                    className="tp-pdf-page"
                    key={entry.id}
                    draggable
                    style={draggingIndex === index ? { opacity: 0.45 } : undefined}
                    onDragStart={(event) => onDragStart(event, index)}
                    onDragOver={onDragOver}
                    onDragLeave={() => setDraggingIndex(null)}
                    onDrop={(event) => onDrop(event, index)}
                    onDragEnd={() => setDraggingIndex(null)}
                  >
                    {entry.source !== null && thumbs[entry.source - 1] ? (
                      <img src={thumbs[entry.source - 1]} alt={ui.t("pageLabel", { page: index + 1 })} draggable={false} />
                    ) : (
                      <div
                        style={{
                          width: "100%",
                          aspectRatio: "1 / 1.414",
                          display: "grid",
                          placeItems: "center",
                          background: "#ffffff",
                          borderRadius: 5,
                          color: "#14151a",
                          fontSize: 11,
                          fontWeight: 700,
                        }}
                      >
                        {ui.t("blankPage")}
                      </div>
                    )}
                    <div className="tp-pdf-page-label">
                      <span>
                        <GripVertical style={{ width: 12, height: 12, verticalAlign: -2, marginRight: 3 }} />
                        {ui.t("pageLabel", { page: index + 1 })}
                      </span>
                      <b>
                        {entry.source === null
                          ? ui.t("blankLabel")
                          : ui.t("originalLabel", { page: entry.source })}
                      </b>
                    </div>
                    <div className="tp-pdf-page-actions">
                      <button
                        type="button"
                        title={ui.t("moveLeft")}
                        aria-label={ui.t("movePageLeft", { page: index + 1 })}
                        disabled={index === 0}
                        onClick={() => move(index, -1)}
                      >
                        <ArrowLeft style={{ width: 13, height: 13 }} />
                      </button>
                      <button
                        type="button"
                        title={ui.t("moveRight")}
                        aria-label={ui.t("movePageRight", { page: index + 1 })}
                        disabled={index === entries.length - 1}
                        onClick={() => move(index, 1)}
                      >
                        <ArrowRight style={{ width: 13, height: 13 }} />
                      </button>
                      <button
                        type="button"
                        title={ui.t("insertBlank")}
                        aria-label={ui.t("insertBlankAfter", { page: index + 1 })}
                        onClick={() => insertBlank(index + 1)}
                      >
                        <Plus style={{ width: 13, height: 13 }} />
                      </button>
                      <button
                        type="button"
                        title={ui.t("deletePage")}
                        aria-label={ui.t("deletePageNumber", { page: index + 1 })}
                        onClick={() => remove(index)}
                      >
                        <Trash2 style={{ width: 13, height: 13 }} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              {loading ? (
                <p className="tp-pdf-inline-note">{ui.t("rendering")}</p>
              ) : null}
            </>
          )}
        </ToolPane>
      }
      controls={
        <PdfControlRail
          footer={
            <PdfDownload
              label={ui.t("action")}
              disabled={entries.length === 0}
              busy={busy}
              onClick={() => void handleDownload()}
            />
          }
        >
          <div className="tp-pdf-field">
            <span className="tp-tool-label">{ui.t("documentLabel")}</span>
            <div className="tp-image-pills">
              <button
                type="button"
                className="tp-image-pill"
                disabled={entries.length === 0}
                onClick={() => insertBlank(entries.length)}
              >
                {ui.t("addBlankEnd")}
              </button>
              <button
                type="button"
                className="tp-image-pill"
                disabled={history.length === 0}
                onClick={undo}
              >
                <Undo2 style={{ width: 12, height: 12, verticalAlign: -2, marginRight: 4 }} />
                {ui.t("undo")}
              </button>
            </div>
          </div>
          <p className="tp-pdf-inline-note">{ui.t("note")}</p>
          <PdfStatus message={notice?.message ?? ""} tone={notice?.tone ?? "info"} />
        </PdfControlRail>
      }
    />
  );
}
