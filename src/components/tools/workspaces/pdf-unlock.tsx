"use client";

import { useId, useState, type CSSProperties } from "react";
import { useTranslations } from "next-intl";
import { ToolPane } from "../workspace-ui";
import { useToolUi } from "./pdf-i18n";
import {
  PdfControlRail,
  PdfDownload,
  PdfDropzone,
  PdfField,
  PdfInput,
  PdfDocumentPreview,
  PdfStatus,
  PdfStudioShell,
  usePdfSource,
} from "./pdf-studio-ui";
import { downloadBlob, readFileBytes, withQpdf } from "./pdf-studio-utils";

type Status = { tone: "info" | "success" | "error"; message: string };

const toggleStyle: CSSProperties = {
  position: "absolute",
  right: 4,
  top: "50%",
  transform: "translateY(-50%)",
  minHeight: 28,
  padding: "0 8px",
};

export default function PdfUnlock() {
  const t = useTranslations("tools");
  const ui = useToolUi("pdf-unlock");

  const controller = usePdfSource();
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<Status | null>(null);

  const passwordId = useId();

  const reset = () => {
    controller.clear();
    setPassword("");
    setShowPassword(false);
    setStatus(null);
  };

  const unlock = async () => {
    const file = controller.file;
    if (!file || !password) return;
    setBusy(true);
    setStatus(null);
    try {
      const bytes = await readFileBytes(file);
      const result = await withQpdf((qpdf) => qpdf.decrypt(bytes.slice(), { password }));
      downloadBlob(
        new Blob([result.output.slice()], { type: "application/pdf" }),
        "unlocked.pdf",
      );
      setStatus({ tone: "success", message: ui.t("success") });
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      const wrongPassword = /password|INVALID_PASSWORD/iu.test(message);
      setStatus({
        tone: "error",
        message: wrongPassword ? ui.t("errorWrong") : ui.t("errorGeneric"),
      });
    } finally {
      setBusy(false);
    }
  };

  const hasFile = Boolean(controller.file);

  return (
    <PdfStudioShell
      slug="pdf-unlock"
      title={t("pdf-unlock.title")}
      icon="KeyRound"
      onSample={() => void controller.loadSample()}
      onReset={reset}
      input={
        <ToolPane id="pdf-unlock-input-title" title={ui.t("paneTitle")}>
          <PdfInput controller={controller} />
          <PdfDropzone
            controller={controller}
            title={hasFile ? ui.t("dropTitleReady") : ui.t("dropTitle")}
            hint={hasFile ? ui.t("dropHintReady") : ui.t("dropHint")}
          >
            {hasFile ? (<PdfDocumentPreview file={controller.file} onReplace={() => controller.inputRef.current?.click()} />
            ) : null}
          </PdfDropzone>
          <PdfStatus message={status?.message ?? ""} tone={status?.tone} />
        </ToolPane>
      }
      controls={
        <PdfControlRail
          footer={
            <PdfDownload
              label={ui.t("action")}
              disabled={!hasFile || !password}
              busy={busy}
              onClick={() => void unlock()}
            />
          }
        >
          <PdfField label={ui.t("passwordLabel")} hint={ui.t("passwordHint")} htmlFor={passwordId}>
            <div style={{ position: "relative" }}>
              <input
                id={passwordId}
                type={showPassword ? "text" : "password"}
                value={password}
                autoComplete="off"
                style={{ paddingRight: 58 }}
                onChange={(event) => setPassword(event.target.value)}
              />
              <button
                type="button"
                className="tp-pdf-secondary"
                style={toggleStyle}
                aria-pressed={showPassword}
                onClick={() => setShowPassword((value) => !value)}
              >
                {showPassword ? ui.t("hide") : ui.t("show")}
              </button>
            </div>
          </PdfField>

          <p className="tp-pdf-inline-note">{ui.t("note")}</p>
        </PdfControlRail>
      }
    />
  );
}
