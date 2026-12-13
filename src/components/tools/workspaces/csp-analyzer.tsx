"use client";

import { useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ShieldCheck } from "lucide-react";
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
  CSP_SAMPLE,
  DIRECTIVES_LABEL,
  EMPTY_POLICY_LABEL,
  INPUT_PLACEHOLDER,
  MAX_POLICY_LENGTH,
  NO_FINDINGS_HINT,
  SEVERITY_LABELS,
  SOURCES_LABEL,
  analyzePolicy,
  cspReport,
  type CspFinding,
  type CspSeverity,
} from "./csp-analyzer.logic";

const SEVERITY_TONES: Readonly<Record<CspSeverity, "danger" | "warning" | "neutral">> = {
  high: "danger",
  medium: "warning",
  low: "neutral",
};

function FindingCard({ finding }: { finding: CspFinding }) {
  return (
    <li className="rounded-[10px] border border-[var(--border)] bg-[var(--bg)] p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[13px] font-medium text-[var(--text)]">{finding.title}</span>
        <ToolBadge tone={SEVERITY_TONES[finding.severity]}>{SEVERITY_LABELS[finding.severity]}</ToolBadge>
      </div>
      <p className="tp-tool-hint !mt-1.5" dir="ltr">{`${finding.directive}: ${finding.evidence}`}</p>
      <p className="tp-tool-hint !mt-1">{finding.detail}</p>
    </li>
  );
}

export default function CspAnalyzer() {
  const tUi = useTranslations("toolUi");
  const ui = useToolUi("csp-analyzer");
  const read = ui.read;
  const sourceRef = useRef<HTMLTextAreaElement | null>(null);
  const [source, setSource] = useState("");

  const trimmed = source.trim();
  const tooLarge = source.length > MAX_POLICY_LENGTH;
  const analysis = useMemo(
    () => (trimmed && !tooLarge ? analyzePolicy(source) : null),
    [source, trimmed, tooLarge],
  );
  const report = useMemo(() => (analysis ? cspReport(analysis) : ""), [analysis]);

  const handleSample = () => {
    setSource(CSP_SAMPLE);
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
      slug="csp-analyzer"
      title={read("title", "CSP Analyzer")}
      icon="Braces"
      sampleLabel={read("sampleLabel", "Try sample")}
      resetLabel={read("clearLabel", "Clear")}
      onSample={handleSample}
      onReset={handleClear}
      ribbonNote={ribbonNote}
      input={
        <ToolPane
          id="tp-csp-input-title"
          title={read("inputLabel", "Content Security Policy")}
          hint={read("emptyHint", "Paste a Content Security Policy header to check its directives.")}
        >
          <textarea
            id="tp-csp-source"
            ref={sourceRef}
            value={source}
            onChange={(event) => setSource(event.target.value)}
            aria-label={read("inputLabel", "Content Security Policy")}
            placeholder={INPUT_PLACEHOLDER}
            spellCheck={false}
            dir="ltr"
            rows={10}
            className="tp-tool-editor scrollbar-thin !mt-2 !min-h-[210px]"
          />
        </ToolPane>
      }
      result={
        <ToolPane
          id="tp-csp-result-title"
          title={read("outputLabel", "Policy report")}
          result
          actions={
            <>
              <CopyButton text={report} label={read("copyLabel", "Copy")} copiedLabel={tUi("copied")} />
              <DownloadButton
                content={report || null}
                fileName="csp-analysis-report.txt"
                label={read("downloadLabel", "Download report")}
                variant="primary"
              />
            </>
          }
        >
          {tooLarge ? (
            <ToolEmpty
              icon={<ShieldCheck className="h-5 w-5" aria-hidden="true" />}
              title={read("tooLargeTitle", "Policy too long")}
              hint={read("errorHint", "This policy is too long. Review up to 100,000 characters at a time.")}
            />
          ) : !trimmed ? (
            <ToolEmpty
              icon={<ShieldCheck className="h-5 w-5" aria-hidden="true" />}
              title={read("emptyTitle", "Nothing analysed yet")}
              hint={read("emptyHint", "Paste a Content Security Policy string to review it locally.")}
            />
          ) : analysis ? (
            <div className="tp-tool-result !gap-2" aria-live="polite">
              <HeroValue
                label={read("resultLabel", "Findings")}
                value={analysis.findings.length === 0 ? "No findings" : `${analysis.findings.length} findings`}
                note={`${analysis.directives} directives · ${analysis.sources} sources`}
              />
              <dl className="tp-tool-stats !mb-0">
                <Stat label={DIRECTIVES_LABEL} value={analysis.directives} />
                <Stat label={SOURCES_LABEL} value={analysis.sources} />
                <Stat label={read("resultLabel", "Findings")} value={analysis.findings.length} />
              </dl>

              {analysis.findings.length > 0 ? (
                <ul className="flex flex-col gap-2" aria-label={read("resultLabel", "Findings")}>
                  {analysis.findings.map((finding) => (
                    <FindingCard key={finding.id} finding={finding} />
                  ))}
                </ul>
              ) : (
                <ToolEmpty
                  icon={<ShieldCheck className="h-5 w-5" aria-hidden="true" />}
                  title={read("noFindingsTitle", "No findings")}
                  hint={NO_FINDINGS_HINT}
                />
              )}

              <div className="rounded-[10px] border border-[var(--border)] bg-[var(--bg)] p-3">
                <span className="tp-tool-hint" dir="ltr">{analysis.normalized || EMPTY_POLICY_LABEL}</span>
              </div>
            </div>
          ) : null}
        </ToolPane>
      }
    />
  );
}
