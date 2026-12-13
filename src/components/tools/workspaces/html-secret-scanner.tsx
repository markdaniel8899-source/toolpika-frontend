"use client";

import { useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Shield } from "lucide-react";
import {
  CopyButton,
  DownloadButton,
  HeroValue,
  Stat,
  ToolBadge,
  ToolEmpty,
  ToolPane,
  ToolShell,
} from "@/components/tools/workspace-ui";
import { useToolUi } from "./pdf-i18n";
import {
  HTML_SECRET_SAMPLE,
  INPUT_PLACEHOLDER,
  LINES_SCANNED_LABEL,
  MAX_SOURCE_LENGTH,
  NO_FINDINGS_HINT,
  SEVERITY_LABELS,
  scanHtmlSecrets,
  secretScanReport,
  type SecretFinding,
  type SecretSeverity,
} from "./html-secret-scanner.logic";

const SEVERITY_TONES: Readonly<Record<SecretSeverity, "danger" | "warning" | "neutral">> = {
  high: "danger",
  medium: "warning",
  low: "neutral",
};

function FindingCard({ finding }: { finding: SecretFinding }) {
  return (
    <li className="rounded-[10px] border border-[var(--border)] bg-[var(--bg)] p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[13px] font-medium text-[var(--text)]">{finding.title}</span>
        <span className="flex items-center gap-2">
          <ToolBadge tone="neutral">{`Line ${finding.line}`}</ToolBadge>
          <ToolBadge tone={SEVERITY_TONES[finding.severity]}>{SEVERITY_LABELS[finding.severity]}</ToolBadge>
        </span>
      </div>
      <p className="tp-tool-hint !mt-1.5" dir="ltr">{finding.masked}</p>
      <p className="tp-tool-hint !mt-1">{finding.detail}</p>
    </li>
  );
}

export default function HtmlSecretScanner() {
  const tUi = useTranslations("toolUi");
  const ui = useToolUi("html-secret-scanner");
  const read = ui.read;
  const sourceRef = useRef<HTMLTextAreaElement | null>(null);
  const [source, setSource] = useState("");

  const trimmed = source.trim();
  const tooLarge = source.length > MAX_SOURCE_LENGTH;
  const result = useMemo(
    () => (trimmed && !tooLarge ? scanHtmlSecrets(source) : null),
    [source, trimmed, tooLarge],
  );
  const report = useMemo(() => (result ? secretScanReport(result) : ""), [result]);

  const handleSample = () => {
    setSource(HTML_SECRET_SAMPLE);
    sourceRef.current?.focus();
  };

  const handleClear = () => {
    setSource("");
    sourceRef.current?.focus();
  };

  const ribbonNote = tUi.has("processedLocallyRibbon")
    ? tUi("processedLocallyRibbon")
    : "Processed 100% locally in your browser.";

  return (
    <ToolShell
      slug="html-secret-scanner"
      title={read("title", "HTML Secret Scanner")}
      icon="ScanEye"
      sampleLabel={read("sampleLabel", "Try sample")}
      resetLabel={read("clearLabel", "Clear")}
      onSample={handleSample}
      onReset={handleClear}
      ribbonNote={ribbonNote}
      input={
        <ToolPane
          id="tp-secret-input-title"
          title={read("inputLabel", "Source to scan")}
          hint={read("emptyHint", "Paste HTML, a JavaScript bundle or an environment file to scan it for leaked secrets.")}
        >
          <textarea
            id="tp-secret-source"
            ref={sourceRef}
            value={source}
            onChange={(event) => setSource(event.target.value)}
            aria-label={read("inputLabel", "Source to scan")}
            placeholder={INPUT_PLACEHOLDER}
            spellCheck={false}
            dir="ltr"
            rows={12}
            className="tp-tool-editor scrollbar-thin !mt-2 !min-h-[240px]"
          />
        </ToolPane>
      }
      result={
        <ToolPane
          id="tp-secret-result-title"
          title={read("outputLabel", "Scan report")}
          result
          actions={
            <>
              <CopyButton text={report} label={read("copyLabel", "Copy")} copiedLabel={tUi("copied")} />
              <DownloadButton
                content={report || null}
                fileName="secret-scan-report.txt"
                label={read("downloadLabel", "Download report")}
                variant="primary"
              />
            </>
          }
        >
          {tooLarge ? (
            <ToolEmpty
              icon={<Shield className="h-5 w-5" aria-hidden="true" />}
              title={read("tooLargeTitle", "Input too large")}
              hint={read("errorHint", "This input is too large. Scan up to 200,000 characters at a time.")}
            />
          ) : !trimmed ? (
            <ToolEmpty
              icon={<Shield className="h-5 w-5" aria-hidden="true" />}
              title={read("emptyTitle", "Nothing scanned yet")}
              hint={read("emptyHint", "Paste HTML or configuration text to scan it locally.")}
            />
          ) : result && result.findings.length > 0 ? (
            <div className="tp-tool-result !gap-2" aria-live="polite">
              <HeroValue
                label={read("resultLabel", "Findings")}
                value={result.findings.length === 0 ? "Clean" : `${result.findings.length} findings`}
                note={`${result.lines} lines scanned · ${result.high} high severity`}
              />
              <dl className="tp-tool-stats !mb-0">
                <Stat label={LINES_SCANNED_LABEL} value={result.lines} />
                <Stat label={read("resultLabel", "Findings")} value={result.findings.length} />
                <Stat label={SEVERITY_LABELS.high} value={result.high} />
              </dl>
              <ul className="flex flex-col gap-2" aria-label={read("resultLabel", "Findings")}>
                {result.findings.map((finding) => (
                  <FindingCard key={finding.id} finding={finding} />
                ))}
              </ul>
            </div>
          ) : (
            <ToolEmpty
              icon={<Shield className="h-5 w-5" aria-hidden="true" />}
              title={read("noFindingsTitle", "No findings")}
              hint={NO_FINDINGS_HINT}
            />
          )}
        </ToolPane>
      }
    />
  );
}
