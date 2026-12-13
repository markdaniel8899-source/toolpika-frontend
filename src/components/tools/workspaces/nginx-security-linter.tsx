"use client";

import { useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Server } from "lucide-react";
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
  INPUT_PLACEHOLDER,
  LINES_LABEL,
  MAX_CONFIG_LENGTH,
  NGINX_SAMPLE,
  NO_FINDINGS_HINT,
  SEVERITY_LABELS,
  SERVERS_LABEL,
  lintNginxConfig,
  nginxLintReport,
  type NginxFinding,
  type NginxSeverity,
} from "./nginx-security-linter.logic";

const SEVERITY_TONES: Readonly<Record<NginxSeverity, "danger" | "warning" | "neutral">> = {
  high: "danger",
  medium: "warning",
  low: "neutral",
};

function FindingCard({ finding }: { finding: NginxFinding }) {
  return (
    <li className="rounded-[10px] border border-[var(--border)] bg-[var(--bg)] p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[13px] font-medium text-[var(--text)]">{finding.title}</span>
        <span className="flex items-center gap-2">
          <ToolBadge tone="neutral">{`Line ${finding.line}`}</ToolBadge>
          <ToolBadge tone={SEVERITY_TONES[finding.severity]}>{SEVERITY_LABELS[finding.severity]}</ToolBadge>
        </span>
      </div>
      <p className="tp-tool-hint !mt-1.5" dir="ltr">{finding.evidence}</p>
      <p className="tp-tool-hint !mt-1">{finding.detail}</p>
    </li>
  );
}

export default function NginxSecurityLinter() {
  const tUi = useTranslations("toolUi");
  const ui = useToolUi("nginx-security-linter");
  const read = ui.read;
  const sourceRef = useRef<HTMLTextAreaElement | null>(null);
  const [source, setSource] = useState("");

  const trimmed = source.trim();
  const tooLarge = source.length > MAX_CONFIG_LENGTH;
  const result = useMemo(
    () => (trimmed && !tooLarge ? lintNginxConfig(source) : null),
    [source, trimmed, tooLarge],
  );
  const report = useMemo(() => (result ? nginxLintReport(result) : ""), [result]);

  const handleSample = () => {
    setSource(NGINX_SAMPLE);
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
      slug="nginx-security-linter"
      title={read("title", "nginx Security Linter")}
      icon="Shield"
      sampleLabel={read("sampleLabel", "Try sample")}
      resetLabel={read("clearLabel", "Clear")}
      onSample={handleSample}
      onReset={handleClear}
      ribbonNote={ribbonNote}
      input={
        <ToolPane
          id="tp-nginx-input-title"
          title={read("inputLabel", "nginx configuration")}
          hint={read("emptyHint", "Paste an nginx server block to audit its security settings.")}
        >
          <textarea
            id="tp-nginx-source"
            ref={sourceRef}
            value={source}
            onChange={(event) => setSource(event.target.value)}
            aria-label={read("inputLabel", "nginx configuration")}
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
          id="tp-nginx-result-title"
          title={read("outputLabel", "Lint report")}
          result
          actions={
            <>
              <CopyButton text={report} label={read("copyLabel", "Copy")} copiedLabel={tUi("copied")} />
              <DownloadButton
                content={report || null}
                fileName="nginx-lint-report.txt"
                label={read("downloadLabel", "Download report")}
                variant="primary"
              />
            </>
          }
        >
          {tooLarge ? (
            <ToolEmpty
              icon={<Server className="h-5 w-5" aria-hidden="true" />}
              title={read("tooLargeTitle", "Configuration too long")}
              hint={read("errorHint", "This configuration is too long. Review up to 100,000 characters at a time.")}
            />
          ) : !trimmed ? (
            <ToolEmpty
              icon={<Server className="h-5 w-5" aria-hidden="true" />}
              title={read("emptyTitle", "Nothing linted yet")}
              hint={read("emptyHint", "Paste an nginx server block to check its security settings locally.")}
            />
          ) : result ? (
            <div className="tp-tool-result !gap-2" aria-live="polite">
              <HeroValue
                label={read("resultLabel", "Findings")}
                value={result.findings.length === 0 ? "No findings" : `${result.findings.length} findings`}
                note={`${result.lines} lines · ${result.serverBlocks} server blocks`}
              />
              <dl className="tp-tool-stats !mb-0">
                <Stat label={LINES_LABEL} value={result.lines} />
                <Stat label={SERVERS_LABEL} value={result.serverBlocks} />
                <Stat label={read("resultLabel", "Findings")} value={result.findings.length} />
              </dl>

              {result.findings.length > 0 ? (
                <ul className="flex flex-col gap-2" aria-label={read("resultLabel", "Findings")}>
                  {result.findings.map((finding) => (
                    <FindingCard key={finding.id} finding={finding} />
                  ))}
                </ul>
              ) : (
                <ToolEmpty
                  icon={<Server className="h-5 w-5" aria-hidden="true" />}
                  title={read("noFindingsTitle", "No findings")}
                  hint={NO_FINDINGS_HINT}
                />
              )}
            </div>
          ) : null}
        </ToolPane>
      }
    />
  );
}
