"use client";

import { useId, useState, type CSSProperties } from "react";
import { useTranslations } from "next-intl";
import { ToolPane } from "../workspace-ui";
import { usePdfErrorMessage, usePdfUi, useToolUi } from "./pdf-i18n";
import {
  PdfControlRail,
  PdfDownload,
  PdfDropzone,
  PdfField,
  PdfInput,
  PdfDocumentPreview,
  PdfStatus,
  PdfStudioShell,
  PdfSwitch,
  usePdfSource,
} from "./pdf-studio-ui";
import {
  downloadBlob,
  passwordStrength,
  readFileBytes,
  withQpdf,
} from "./pdf-studio-utils";

type Status = { tone: "info" | "success" | "error"; message: string };

const toggleStyle: CSSProperties = {
  position: "absolute",
  right: 4,
  top: "50%",
  transform: "translateY(-50%)",
  minHeight: 28,
  padding: "0 8px",
};

export default function PdfProtectPassword() {
  const t = useTranslations("tools");
  const ui = useToolUi("pdf-protect-password");
  const chrome = usePdfUi();
  const pdfError = usePdfErrorMessage();

  const controller = usePdfSource();
  const [userPassword, setUserPassword] = useState("");
  const [ownerPassword, setOwnerPassword] = useState("");
  const [showUser, setShowUser] = useState(false);
  const [showOwner, setShowOwner] = useState(false);
  const [allowPrint, setAllowPrint] = useState(true);
  const [allowCopy, setAllowCopy] = useState(true);
  const [allowEdit, setAllowEdit] = useState(true);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<Status | null>(null);

  const userId = useId();
  const ownerId = useId();
  const strength = passwordStrength(userPassword);
  const strengthLabel = chrome.strength(strength.score);

  const reset = () => {
    controller.clear();
    setUserPassword("");
    setOwnerPassword("");
    setShowUser(false);
    setShowOwner(false);
    setAllowPrint(true);
    setAllowCopy(true);
    setAllowEdit(true);
    setStatus(null);
  };

  const protect = async () => {
    const file = controller.file;
    if (!file) return;
    if (!userPassword) {
      setStatus({ tone: "error", message: ui.t("errorNoPassword") });
      return;
    }
    setBusy(true);
    setStatus(null);
    try {
      const bytes = await readFileBytes(file);
      const result = await withQpdf((qpdf) =>
        qpdf.encrypt(bytes, {
          userPassword,
          ownerPassword: ownerPassword.trim() || userPassword,
          allow: { print: allowPrint, extract: allowCopy, modify: allowEdit },
          bits: 256,
        }),
      );
      downloadBlob(
        new Blob([result.output.slice()], { type: "application/pdf" }),
        "protected.pdf",
      );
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
      slug="pdf-protect-password"
      title={t("pdf-protect-password.title")}
      icon="Lock"
      onSample={() => void controller.loadSample()}
      onReset={reset}
      input={
        <ToolPane id="pdf-protect-password-input-title" title={ui.t("paneTitle")}>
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
              disabled={!hasFile || !userPassword}
              busy={busy}
              onClick={() => void protect()}
            />
          }
        >
          <PdfField label={ui.t("userLabel")} hint={ui.t("userHint")} htmlFor={userId}>
            <div style={{ position: "relative" }}>
              <input
                id={userId}
                type={showUser ? "text" : "password"}
                value={userPassword}
                autoComplete="new-password"
                style={{ paddingRight: 58 }}
                onChange={(event) => setUserPassword(event.target.value)}
              />
              <button
                type="button"
                className="tp-pdf-secondary"
                style={toggleStyle}
                aria-pressed={showUser}
                onClick={() => setShowUser((value) => !value)}
              >
                {showUser ? ui.t("hide") : ui.t("show")}
              </button>
            </div>
          </PdfField>

          <div className="tp-pdf-field">
            <span className="tp-tool-label">{ui.t("strengthLabel")}</span>
            <div className="tp-pdf-strength" role="img" aria-label={`${ui.t("strengthLabel")}: ${strengthLabel}`}>
              {[1, 2, 3, 4].map((step) => (
                <i key={step} data-on={strength.score >= step ? "true" : "false"} />
              ))}
            </div>
            <p className="tp-pdf-hint">{strengthLabel}</p>
          </div>

          <PdfField label={ui.t("ownerLabel")} hint={ui.t("ownerHint")} htmlFor={ownerId}>
            <div style={{ position: "relative" }}>
              <input
                id={ownerId}
                type={showOwner ? "text" : "password"}
                value={ownerPassword}
                autoComplete="new-password"
                placeholder={ui.t("ownerPlaceholder")}
                style={{ paddingRight: 58 }}
                onChange={(event) => setOwnerPassword(event.target.value)}
              />
              <button
                type="button"
                className="tp-pdf-secondary"
                style={toggleStyle}
                aria-pressed={showOwner}
                onClick={() => setShowOwner((value) => !value)}
              >
                {showOwner ? ui.t("hide") : ui.t("show")}
              </button>
            </div>
          </PdfField>

          <div className="tp-pdf-field">
            <span className="tp-tool-label">{ui.t("permissionsLabel")}</span>
            <PdfSwitch label={ui.t("allowPrint")} checked={allowPrint} onChange={setAllowPrint} />
            <PdfSwitch label={ui.t("allowCopy")} checked={allowCopy} onChange={setAllowCopy} />
            <PdfSwitch label={ui.t("allowEdit")} checked={allowEdit} onChange={setAllowEdit} />
          </div>

          <p className="tp-pdf-inline-note">{ui.t("note")}</p>
        </PdfControlRail>
      }
    />
  );
}
