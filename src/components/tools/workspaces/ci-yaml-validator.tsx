"use client";

import { useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { FileText } from "lucide-react";
import {
  CodeOutput,
  HeroValue,
  ToolBadge,
  ToolEmpty,
  ToolPane,
  ToolShell,
} from "@/components/tools/workspace-ui";
import { useToolUi } from "./pdf-i18n";
import {
  SAMPLE_CI_YAML,
  formatYamlReport,
  validateYaml,
  type YamlIssue,
} from "./ci-yaml-validator.logic";

function IssueRow({ issue }: { issue: YamlIssue }) {
  const tone = issue.severity === "error" ? "danger" : "warning";
  return (
    <li className="tp-tool-group tp-tool-group--flush" style={{ marginBottom: 8 }}>
      <div className="flex flex-wrap items-center gap-2">
        <ToolBadge tone={tone}>Line {issue.line}</ToolBadge>
        <span style={{ fontSize: 12, color: "var(--muted)" }}>
          column {issue.column} · {issue.rule}
        </span>
      </div>
      <p style={{ fontSize: 13, margin: "4px 0 0" }}>{issue.message}</p>
    </li>
  );
}

export default function CiYamlValidator() {
  const tw = useTranslations("tools");
  const tUi = useTranslations("toolUi");
  const ui = useToolUi("ci-yaml-validator");
  const label = (key: string, fallback: string) => ui.read(key, fallback);
  const title = tw.has("ci-yaml-validator.title")
    ? tw("ci-yaml-validator.title")
    : "CI YAML Validator";
  const ribbon = tUi.has("processedLocally")
    ? tUi("processedLocally")
    : "Processed 100% locally in your browser.";

  const [source, setSource] = useState("");
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  const report = useMemo(() => (source.trim() ? validateYaml(source) : null), [source]);
  const reportText = report ? formatYamlReport(report) : "";
  const errors = report?.issues.filter((issue) => issue.severity === "error").length ?? 0;
  const warnings = (report?.issues.length ?? 0) - errors;
  const platform = report?.platform === "github"
    ? "GitHub Actions"
    : report?.platform === "gitlab"
      ? "GitLab CI"
      : "Not detected";

  const handleSample = () => {
    setSource(SAMPLE_CI_YAML);
    inputRef.current?.focus();
  };
  const handleClear = () => {
    setSource("");
    inputRef.current?.focus();
  };

  return (
    <ToolShell
      slug="ci-yaml-validator"
      title={title}
      icon="FileText"
      sampleLabel={label("sampleLabel", "Try sample")}
      resetLabel={label("clearLabel", "Clear")}
      onSample={handleSample}
      onReset={handleClear}
      ribbonNote={ribbon}
      bodyClassName="tp-image-body--6-6"
      input={
        <ToolPane
          id="ci-yaml-input-title"
          title={label("inputLabel", "CI YAML")}
          hint={label("emptyHint", "Paste a GitHub Actions or GitLab CI file. Tab indentation and duplicate keys are reported.")}
        >
          <textarea
            ref={inputRef}
            value={source}
            onChange={(event) => setSource(event.target.value)}
            aria-label={label("inputLabel", "CI YAML")}
            placeholder={"name: CI\non:\n  push:\njobs:\n  build:\n    runs-on: ubuntu-latest"}
            spellCheck={false}
            dir="ltr"
            className="tp-tool-editor scrollbar-thin"
            style={{ minHeight: 340 }}
          />
        </ToolPane>
      }
      result={
        <ToolPane
          id="ci-yaml-result-title"
          title={label("outputLabel", "Validation report")}
          result
        >
          {!report ? (
            <ToolEmpty
              icon={<FileText aria-hidden="true" />}
              title={label("resultLabel", "Validation report")}
              hint={label("emptyHint", "Paste a CI file or try the sample to see the findings.")}
            />
          ) : (
            <>
              <HeroValue
                label={label("resultLabel", "Validation report")}
                value={report.issues.length === 0 ? "Valid" : `${report.issues.length} issue${report.issues.length === 1 ? "" : "s"}`}
                note={`${report.lineCount} lines · ${report.jobCount} jobs`}
              />
              <div className="flex flex-wrap items-center gap-2" style={{ marginBottom: 12, marginTop: 12 }}>
                <ToolBadge tone="neutral">{platform}</ToolBadge>
                <ToolBadge tone="neutral">{report.lineCount} lines</ToolBadge>
                <ToolBadge tone="neutral">{report.jobCount} jobs</ToolBadge>
                {errors > 0 ? <ToolBadge tone="danger">{errors} errors</ToolBadge> : null}
                {warnings > 0 ? <ToolBadge tone="warning">{warnings} warnings</ToolBadge> : null}
              </div>
              {report.issues.length === 0 ? (
                <p className="tp-field-hint" style={{ marginBottom: 12 }}>
                  {label("noIssuesLabel", "No problems found in this file.")}
                </p>
              ) : (
                <ul style={{ listStyle: "none", margin: "0 0 14px", padding: 0 }}>
                  {report.issues.map((issue, index) => (
                    <IssueRow key={`${issue.line}-${issue.rule}-${index}`} issue={issue} />
                  ))}
                </ul>
              )}
              <CodeOutput
                code={reportText}
                language="text"
                label={label("reportLabel", "Validation report")}
                fileName="ci-yaml-report.txt"
                downloadTone="primary"
                bodyClassName="scrollbar-thin"
                wrap
              />
            </>
          )}
        </ToolPane>
      }
    />
  );
}
