"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { FileText } from "lucide-react";
import { PairWorkspace } from "./pair-workspace-ui";
import { ToolBadge } from "@/components/tools/workspace-ui";
import { XML_SAMPLE, formatXml, parseXml, testXPath, validateXml } from "./xml-formatter.logic";

export default function XmlFormatter() {
  const tw = useTranslations("tools");
  const [source, setSource] = useState("");
  const [indent, setIndent] = useState(2);
  const [xpath, setXpath] = useState("//book");

  const validation = useMemo(() => (source.trim() ? validateXml(source) : null), [source]);
  const formatted = useMemo(
    () => (source.trim() ? formatXml(source, indent) : null),
    [source, indent],
  );

  const xpathResult = useMemo(() => {
    if (!source.trim() || !xpath.trim()) return null;
    const { doc } = parseXml(source);
    if (!doc) return null;
    return testXPath(doc, xpath);
  }, [source, xpath]);

  const issue = validation?.issues[0];

  return (
    <PairWorkspace
      slug="xml-formatter"
      title={tw("xml-formatter.title")}
      icon="FileText"
      sampleLabel={tw("xml-formatter.trySample")}
      resetLabel={tw("xml-formatter.clear")}
      onSample={() => setSource(XML_SAMPLE)}
      onReset={() => setSource("")}
      inputLabel={tw("xml-formatter.inputLabel")}
      inputHint={tw("xml-formatter.inputHint")}
      inputValue={source}
      onInputChange={setSource}
      inputPlaceholder={tw("xml-formatter.inputPlaceholder")}
      outputLabel={tw("xml-formatter.outputLabel")}
      outputHint={tw("xml-formatter.outputHint")}
      outputCode={formatted?.xml ?? ""}
      outputLanguage="text"
      outputFileName="formatted.xml"
      outputMimeType="application/xml"
      outputEmptyTitle={tw("xml-formatter.emptyTitle")}
      outputEmptyHint={tw("xml-formatter.emptyHint")}
      outputEmptyIcon={<FileText aria-hidden="true" />}
      notice={issue ? `${issue.message} (line ${issue.line}, column ${issue.column})` : undefined}
      noticeTone="danger"
      outputFooter={
        formatted?.xml ? (
          <div className="flex flex-wrap items-center gap-2">
            <ToolBadge tone="success">{tw("xml-formatter.validLabel")}</ToolBadge>
            <ToolBadge tone="neutral">
              {tw("xml-formatter.elementsLabel")}: {formatted.elementCount}
            </ToolBadge>
            <ToolBadge tone="neutral">
              {tw("xml-formatter.attributesLabel")}: {formatted.attributeCount}
            </ToolBadge>
          </div>
        ) : null
      }
      options={
        <div className="tp-tool-options-grid tp-tool-options-grid--two">
          <div className="tp-tool-group">
            <label className="tp-tool-label" htmlFor="xml-formatter-indent">
              {tw("xml-formatter.indentLabel")}
            </label>
            <select
              id="xml-formatter-indent"
              className="tp-field-input"
              value={String(indent)}
              onChange={(event) => setIndent(Number(event.target.value))}
            >
              <option value="2">2 {tw("xml-formatter.spacesLabel")}</option>
              <option value="4">4 {tw("xml-formatter.spacesLabel")}</option>
            </select>
            <p className="tp-tool-hint">{tw("xml-formatter.indentHint")}</p>
          </div>
          <div className="tp-tool-group">
            <label className="tp-tool-label" htmlFor="xml-formatter-xpath">
              {tw("xml-formatter.xpathLabel")}
            </label>
            <input
              id="xml-formatter-xpath"
              type="text"
              className="tp-field-input"
              value={xpath}
              onChange={(event) => setXpath(event.target.value)}
              placeholder="//book"
              spellCheck={false}
              dir="ltr"
            />
            <p className="tp-tool-hint">{tw("xml-formatter.xpathHint")}</p>
          </div>
          {xpathResult ? (
            <div className="tp-tool-group tp-tool-group--flush" style={{ gridColumn: "1 / -1" }}>
              <div className="flex flex-wrap items-center gap-2">
                <ToolBadge tone={xpathResult.ok ? "success" : "danger"}>
                  {xpathResult.ok
                    ? `${xpathResult.count} ${tw("xml-formatter.matchesLabel")}`
                    : tw("xml-formatter.xpathErrorLabel")}
                </ToolBadge>
              </div>
              {xpathResult.error ? (
                <p className="tp-tool-hint" role="alert">{xpathResult.error}</p>
              ) : null}
              {xpathResult.values.length > 0 ? (
                <pre
                  className="tp-code-editor-body scrollbar-thin"
                  dir="ltr"
                  style={{ maxHeight: 180, marginTop: 8 }}
                >
                  {xpathResult.values.join("\n\n")}
                </pre>
              ) : null}
            </div>
          ) : null}
        </div>
      }
    />
  );
}
