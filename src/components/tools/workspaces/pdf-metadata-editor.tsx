"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { ToolPane } from "../workspace-ui";
import { usePdfErrorMessage, useToolUi } from "./pdf-i18n";
import {
  PdfControlRail,
  PdfDownload,
  PdfDropzone,
  PdfField,
  PdfInput,
  PdfDocumentPreview,
  PdfSecondary,
  PdfStatus,
  PdfStudioShell,
  usePdfSource,
} from "./pdf-studio-ui";
import { downloadBlob, readFileBytes } from "./pdf-studio-utils";

type FieldKey = "title" | "author" | "subject" | "keywords" | "creator" | "producer";
type FieldValues = Record<FieldKey, string>;
type Status = { tone: "info" | "success" | "error"; message: string };

const EMPTY_FIELDS: FieldValues = {
  title: "",
  author: "",
  subject: "",
  keywords: "",
  creator: "",
  producer: "",
};

export default function PdfMetadataEditor() {
  const t = useTranslations("tools");
  const ui = useToolUi("pdf-metadata-editor");
  const pdfError = usePdfErrorMessage();

  const controller = usePdfSource();
  const [fields, setFields] = useState<FieldValues>({ ...EMPTY_FIELDS });
  const [present, setPresent] = useState<FieldKey[]>([]);
  const [stripXmp, setStripXmp] = useState(false);
  const [reading, setReading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<Status | null>(null);

  const definitions = useMemo(
    () => [
      { key: "title" as FieldKey, label: ui.t("fieldTitle") },
      { key: "author" as FieldKey, label: ui.t("fieldAuthor") },
      { key: "subject" as FieldKey, label: ui.t("fieldSubject") },
      { key: "keywords" as FieldKey, label: ui.t("fieldKeywords") },
      { key: "creator" as FieldKey, label: ui.t("fieldCreator") },
      { key: "producer" as FieldKey, label: ui.t("fieldProducer") },
    ],
    [ui],
  );

  useEffect(() => {
    let cancelled = false;
    const file = controller.file;

    const read = async () => {
      // Yield before touching state so the updates land outside the
      // synchronous effect body and React does not see a cascading render.
      await Promise.resolve();
      if (cancelled) return;
      if (!file) {
        setFields({ ...EMPTY_FIELDS });
        setPresent([]);
        setStripXmp(false);
        setReading(false);
        return;
      }
      setReading(true);
      try {
        const { PDFDocument } = await import("pdf-lib");
        const bytes = await readFileBytes(file);
        // `updateMetadata: false` keeps pdf-lib from overwriting the Producer
        // field on load, so the original value can still be read and edited.
        const pdfDoc = await PDFDocument.load(bytes.slice(), {
          ignoreEncryption: true,
          updateMetadata: false,
        });
        const next: FieldValues = {
          title: pdfDoc.getTitle() ?? "",
          author: pdfDoc.getAuthor() ?? "",
          subject: pdfDoc.getSubject() ?? "",
          keywords: pdfDoc.getKeywords() ?? "",
          creator: pdfDoc.getCreator() ?? "",
          producer: pdfDoc.getProducer() ?? "",
        };
        if (cancelled) return;
        setFields(next);
        setPresent(
          (Object.keys(next) as FieldKey[]).filter((key) => next[key].trim()),
        );
      } catch {
        if (!cancelled) {
          setFields({ ...EMPTY_FIELDS });
          setPresent([]);
          setStatus({ tone: "error", message: ui.t("errorRead") });
        }
      } finally {
        if (!cancelled) setReading(false);
      }
    };

    void read();
    return () => {
      cancelled = true;
    };
    // The copy is read through the translator inside the effect, but the
    // effect must not re-run when a label changes: only a new file does.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [controller.file]);

  const reset = () => {
    controller.clear();
    setFields({ ...EMPTY_FIELDS });
    setPresent([]);
    setStripXmp(false);
    setStatus(null);
  };

  const update = (key: FieldKey, value: string) => {
    setFields((current) => ({ ...current, [key]: value }));
    setStripXmp(false);
  };

  const stripAll = () => {
    setFields({ ...EMPTY_FIELDS });
    setStripXmp(true);
    setStatus({ tone: "info", message: ui.t("cleared") });
  };

  const save = async () => {
    const file = controller.file;
    if (!file) return;
    setBusy(true);
    setStatus(null);
    try {
      const { PDFDocument, PDFName } = await import("pdf-lib");
      const bytes = await readFileBytes(file);
      const pdfDoc = await PDFDocument.load(bytes.slice(), {
        ignoreEncryption: true,
        updateMetadata: false,
      });
      const title = fields.title.trim();
      const author = fields.author.trim();
      const subject = fields.subject.trim();
      const keywords = fields.keywords.trim();
      const creator = fields.creator.trim();
      const producer = fields.producer.trim();

      pdfDoc.setTitle(title);
      pdfDoc.setAuthor(author);
      pdfDoc.setSubject(subject);
      pdfDoc.setKeywords(
        keywords ? keywords.split(",").map((word) => word.trim()).filter(Boolean) : [],
      );
      pdfDoc.setCreator(creator);
      pdfDoc.setProducer(producer);

      if (stripXmp) {
        pdfDoc.catalog.delete(PDFName.of("Metadata"));
        pdfDoc.setCreator("");
        pdfDoc.setProducer("");
      }

      const saved = await pdfDoc.save({ useObjectStreams: true });
      downloadBlob(new Blob([saved.slice()], { type: "application/pdf" }), "metadata-updated.pdf");
      setStatus({ tone: "success", message: ui.t("success") });
    } catch (error) {
      setStatus({ tone: "error", message: pdfError(error) });
    } finally {
      setBusy(false);
    }
  };

  const hasFile = Boolean(controller.file);

  return (
    <PdfStudioShell
      slug="pdf-metadata-editor"
      title={t("pdf-metadata-editor.title")}
      icon="FileText"
      onSample={() => void controller.loadSample()}
      onReset={reset}
      input={
        <ToolPane id="pdf-metadata-editor-input-title" title={ui.t("paneTitle")}>
          <PdfInput controller={controller} />
          <PdfDropzone
            controller={controller}
            title={hasFile ? ui.t("dropTitleReady") : ui.t("dropTitle")}
            hint={hasFile ? ui.t("dropHintReady") : ui.t("dropHint")}
          >
            {hasFile ? (<PdfDocumentPreview file={controller.file} onReplace={() => controller.inputRef.current?.click()} />
            ) : null}
          </PdfDropzone>
          {hasFile ? (
            <p className="tp-pdf-inline-note">
              {ui.t("fieldsFound")}{" "}
              {present.length
                ? present
                  .map((key) => definitions.find((field) => field.key === key)?.label ?? key)
                  .join(", ")
                : ui.t("fieldsNone")}
              {reading ? ` ${ui.t("fieldsReading")}` : ""}
            </p>
          ) : null}
          <PdfStatus message={status?.message ?? ""} tone={status?.tone} />
        </ToolPane>
      }
      controls={
        <PdfControlRail
          footer={
            <PdfDownload
              label={ui.t("action")}
              disabled={!hasFile || reading}
              busy={busy}
              onClick={() => void save()}
            />
          }
        >
          {definitions.map((field) => (
            <PdfField
              key={field.key}
              label={present.includes(field.key) ? `${field.label}${ui.t("presentSuffix")}` : field.label}
              hint={present.includes(field.key) ? ui.t("presentHint") : undefined}
            >
              <input
                type="text"
                value={fields[field.key]}
                maxLength={300}
                onChange={(event) => update(field.key, event.target.value)}
              />
            </PdfField>
          ))}

          <div className="tp-pdf-field">
            <PdfSecondary onClick={stripAll} disabled={!hasFile}>
              {ui.t("stripAll")}
            </PdfSecondary>
            <p className="tp-pdf-hint">{ui.t("stripHint")}</p>
          </div>
          {stripXmp ? <p className="tp-pdf-inline-note">{ui.t("wipeActive")}</p> : null}
        </PdfControlRail>
      }
    />
  );
}
