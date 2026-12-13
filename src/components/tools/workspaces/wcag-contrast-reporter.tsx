"use client";

import { useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Contrast } from "lucide-react";
import {
  CodeOutput,
  HeroValue,
  ToolBadge,
  ToolEmpty,
  ToolPane,
  ToolShell,
  selectClassName,
} from "@/components/tools/workspace-ui";
import { useToolUi } from "./pdf-i18n";
import {
  SAMPLE_BACKGROUND,
  SAMPLE_FOREGROUND,
  SAMPLE_HTML,
  contrastRatio,
  formatContrastReport,
  pairVerdict,
  parseColor,
  scanHtml,
  type A11yIssue,
} from "./wcag-contrast-reporter.logic";

function ColorField({
  id,
  caption,
  value,
  onChange,
}: {
  id: string;
  caption: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const parsed = parseColor(value);
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="tp-tool-label">{caption}</label>
      <div className="flex items-center gap-2">
        <input
          type="color"
          value={parsed?.hex ?? "#ffffff"}
          onChange={(event) => onChange(event.target.value)}
          aria-label={`${caption} picker`}
          style={{ width: 38, height: 38, padding: 2, border: "1px solid var(--border)", borderRadius: 8, background: "var(--bg)" }}
        />
        <input
          id={id}
          className={selectClassName}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder="#4a5568"
          spellCheck={false}
          dir="ltr"
          aria-invalid={Boolean(value.trim()) && !parsed}
        />
      </div>
    </div>
  );
}

function IssueRow({ issue }: { issue: A11yIssue }) {
  return (
    <li className="tp-tool-group tp-tool-group--flush" style={{ marginBottom: 8 }}>
      <div className="flex flex-wrap items-center gap-2">
        <ToolBadge tone="warning">Line {issue.line}</ToolBadge>
        <span style={{ fontSize: 12, color: "var(--muted)" }}>{issue.kind}</span>
      </div>
      <p style={{ fontSize: 13, margin: "4px 0 0" }}>{issue.message}</p>
      <code dir="ltr" style={{ fontSize: 11, color: "var(--muted)" }}>{issue.element}</code>
    </li>
  );
}

export default function WcagContrastReporter() {
  const tw = useTranslations("tools");
  const tUi = useTranslations("toolUi");
  const ui = useToolUi("wcag-contrast-reporter");
  const label = (key: string, fallback: string) => ui.read(key, fallback);
  const title = tw.has("wcag-contrast-reporter.title")
    ? tw("wcag-contrast-reporter.title")
    : "WCAG Contrast Reporter";
  const ribbon = tUi.has("processedLocally")
    ? tUi("processedLocally")
    : "Processed 100% locally in your browser.";

  const [foregroundText, setForegroundText] = useState("");
  const [backgroundText, setBackgroundText] = useState("");
  const [html, setHtml] = useState("");
  const htmlRef = useRef<HTMLTextAreaElement | null>(null);

  const foreground = parseColor(foregroundText);
  const background = parseColor(backgroundText);
  const badColor = Boolean(foregroundText.trim()) && !foreground
    ? foregroundText
    : Boolean(backgroundText.trim()) && !background
      ? backgroundText
      : "";
  const anyInput = Boolean(foregroundText.trim() || backgroundText.trim() || html.trim());
  const ratio = foreground && background ? contrastRatio(foreground, background) : null;
  const verdict = ratio === null ? null : pairVerdict(ratio);
  const issues = useMemo(() => scanHtml(html), [html]);
  const reportText = foreground && background && verdict
    ? formatContrastReport(foreground, background, verdict, issues)
    : "";

  const handleSample = () => {
    setForegroundText(SAMPLE_FOREGROUND);
    setBackgroundText(SAMPLE_BACKGROUND);
    setHtml(SAMPLE_HTML);
    htmlRef.current?.focus();
  };
  const handleClear = () => {
    setForegroundText("");
    setBackgroundText("");
    setHtml("");
    htmlRef.current?.focus();
  };

  const verdictItems = verdict ? [
    { caption: "AA normal", pass: verdict.aaNormal, target: "4.5:1" },
    { caption: "AA large", pass: verdict.aaLarge, target: "3:1" },
    { caption: "AAA normal", pass: verdict.aaaNormal, target: "7:1" },
    { caption: "AAA large", pass: verdict.aaaLarge, target: "4.5:1" },
  ] : [];

  return (
    <ToolShell
      slug="wcag-contrast-reporter"
      title={title}
      icon="Contrast"
      sampleLabel={label("sampleLabel", "Try sample")}
      resetLabel={label("clearLabel", "Clear")}
      onSample={handleSample}
      onReset={handleClear}
      ribbonNote={ribbon}
      bodyClassName="tp-image-body--6-6"
      input={
        <ToolPane
          id="wcag-input-title"
          title={label("inputLabel", "Colours and HTML")}
          hint={label("emptyHint", "Pick a foreground and background pair, then paste HTML to scan for common issues.")}
        >
          <div className="grid grid-cols-2 gap-3">
            <ColorField
              id="wcag-foreground"
              caption={label("foregroundLabel", "Foreground")}
              value={foregroundText}
              onChange={setForegroundText}
            />
            <ColorField
              id="wcag-background"
              caption={label("backgroundLabel", "Background")}
              value={backgroundText}
              onChange={setBackgroundText}
            />
          </div>
          {badColor ? (
            <p className="tp-tool-error" role="alert" style={{ marginTop: 10 }}>
              {label("errorHint", "Use a hex, rgb or named color for both fields.")}
            </p>
          ) : null}
          <label htmlFor="wcag-html" className="tp-tool-label" style={{ marginTop: 16, display: "block" }}>
            {label("htmlLabel", "HTML source")}
          </label>
          <textarea
            ref={htmlRef}
            id="wcag-html"
            value={html}
            onChange={(event) => setHtml(event.target.value)}
            aria-label={label("htmlLabel", "HTML source")}
            placeholder={'<img src="photo.png">'}
            spellCheck={false}
            className="tp-tool-editor scrollbar-thin"
            style={{ minHeight: 180, marginTop: 8 }}
          />
        </ToolPane>
      }
      result={
        <ToolPane
          id="wcag-result-title"
          title={label("outputLabel", "Accessibility report")}
          result
        >
          {!anyInput ? (
            <ToolEmpty
              icon={<Contrast aria-hidden="true" />}
              title={label("resultLabel", "Contrast report")}
              hint={label("emptyHint", "Add two colors or paste HTML, or try the sample to get started.")}
            />
          ) : (
            <>
              {badColor ? (
                <p className="tp-tool-error" role="alert" style={{ marginBottom: 12 }}>
                  {label("errorHint", "Use a hex, rgb or named color for both fields.")}
                </p>
              ) : null}
              {verdict && foreground && background ? (
                <>
                  <HeroValue
                    label={label("ratioLabel", "Contrast ratio")}
                    value={`${verdict.ratio.toFixed(2)}:1`}
                    note={`${foreground.hex} on ${background.hex}`}
                  />
                  <div
                    style={{
                      marginTop: 12,
                      padding: "14px 16px",
                      borderRadius: 12,
                      backgroundColor: background.hex,
                      color: foreground.hex,
                      fontSize: 16,
                      fontWeight: 600,
                    }}
                  >
                    Sample text Aa
                  </div>
                  <div className="flex flex-wrap justify-center gap-2" style={{ marginTop: 12 }}>
                    {verdictItems.map((item) => (
                      <ToolBadge key={item.caption} tone={item.pass ? "accent" : "danger"}>
                        {item.caption}: {item.pass ? "pass" : "fail"} ({item.target})
                      </ToolBadge>
                    ))}
                  </div>
                </>
              ) : null}
              {html.trim() ? (
                <>
                  <p className="tp-tool-label" style={{ marginTop: 16 }}>
                    {label("htmlFindingsLabel", "HTML findings")}: {issues.length}
                  </p>
                  {issues.length === 0 ? (
                    <p className="tp-field-hint" style={{ marginTop: 6 }}>
                      {label("noIssuesLabel", "No issues found in the pasted HTML.")}
                    </p>
                  ) : (
                    <ul style={{ listStyle: "none", margin: "8px 0 0", padding: 0 }}>
                      {issues.map((issue, index) => (
                        <IssueRow key={`${issue.line}-${issue.kind}-${index}`} issue={issue} />
                      ))}
                    </ul>
                  )}
                </>
              ) : null}
              {reportText ? (
                <div style={{ marginTop: 16 }}>
                  <CodeOutput
                    code={reportText}
                    language="text"
                    label={label("reportLabel", "Contrast report")}
                    fileName="wcag-report.txt"
                    downloadTone="primary"
                    bodyClassName="scrollbar-thin"
                    wrap
                  />
                </div>
              ) : null}
            </>
          )}
        </ToolPane>
      }
    />
  );
}
