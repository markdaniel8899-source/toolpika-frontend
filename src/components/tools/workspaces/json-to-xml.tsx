"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Code } from "lucide-react";
import { PairWorkspace } from "./pair-workspace-ui";
import { SegmentedControl, ToolBadge } from "@/components/tools/workspace-ui";
import { JSON_SAMPLE, isValidTagName, jsonToXml } from "./json-to-xml.logic";

export default function JsonToXml() {
  const tw = useTranslations("tools");
  const [source, setSource] = useState("");
  const [rootTag, setRootTag] = useState("root");
  const [pretty, setPretty] = useState(true);
  const [cdata, setCdata] = useState(false);

  const result = useMemo(() => {
    if (!source.trim()) return { xml: "", elementCount: 0, error: "" };
    try {
      const value = JSON.parse(source) as unknown;
      const output = jsonToXml(value, { rootTag, pretty, cdata, indent: 2 });
      return { xml: output.xml, elementCount: output.elementCount, error: "" };
    } catch (error) {
      return {
        xml: "",
        elementCount: 0,
        error: error instanceof Error ? error.message : tw("json-to-xml.invalidJson"),
      };
    }
  }, [source, rootTag, pretty, cdata, tw]);

  const tagValid = isValidTagName(rootTag);

  return (
    <PairWorkspace
      slug="json-to-xml"
      title={tw("json-to-xml.title")}
      icon="Code"
      sampleLabel={tw("json-to-xml.trySample")}
      resetLabel={tw("json-to-xml.clear")}
      onSample={() => setSource(JSON_SAMPLE)}
      onReset={() => setSource("")}
      inputLabel={tw("json-to-xml.inputLabel")}
      inputHint={tw("json-to-xml.inputHint")}
      inputValue={source}
      onInputChange={setSource}
      inputPlaceholder={tw("json-to-xml.inputPlaceholder")}
      outputLabel={tw("json-to-xml.outputLabel")}
      outputHint={tw("json-to-xml.outputHint")}
      outputCode={result.xml}
      outputLanguage="text"
      outputFileName="data.xml"
      outputMimeType="application/xml"
      outputEmptyTitle={tw("json-to-xml.emptyTitle")}
      outputEmptyHint={tw("json-to-xml.emptyHint")}
      outputEmptyIcon={<Code aria-hidden="true" />}
      notice={result.error || (!tagValid ? tw("json-to-xml.invalidTag") : undefined)}
      noticeTone="danger"
      outputFooter={
        result.xml ? (
          <div className="flex flex-wrap items-center gap-2">
            <ToolBadge tone="success">{tw("json-to-xml.validLabel")}</ToolBadge>
            <ToolBadge tone="neutral">
              {tw("json-to-xml.elementsLabel")}: {result.elementCount}
            </ToolBadge>
            <ToolBadge tone="accent">{rootTag}</ToolBadge>
          </div>
        ) : null
      }
      options={
        <div className="tp-tool-options-grid tp-tool-options-grid--two">
          <div className="tp-tool-group">
            <label className="tp-tool-label" htmlFor="json-to-xml-root">
              {tw("json-to-xml.rootLabel")}
            </label>
            <input
              id="json-to-xml-root"
              type="text"
              className="tp-field-input"
              value={rootTag}
              onChange={(event) => setRootTag(event.target.value)}
              aria-invalid={!tagValid}
            />
            <p className="tp-tool-hint">{tw("json-to-xml.rootHint")}</p>
          </div>
          <div className="tp-tool-group">
            <span className="tp-tool-group-title">{tw("json-to-xml.formatLabel")}</span>
            <SegmentedControl<"pretty" | "minified">
              label={tw("json-to-xml.formatLabel")}
              value={pretty ? "pretty" : "minified"}
              options={[
                { value: "pretty", label: tw("json-to-xml.pretty") },
                { value: "minified", label: tw("json-to-xml.minified") },
              ]}
              onChange={(value) => setPretty(value === "pretty")}
            />
          </div>
          <div className="tp-tool-group tp-tool-group--flush">
            <label className="tp-check-row" htmlFor="json-to-xml-cdata">
              <input
                id="json-to-xml-cdata"
                type="checkbox"
                className="tp-checkbox"
                checked={cdata}
                onChange={(event) => setCdata(event.target.checked)}
              />
              <span className="tp-check-label">{tw("json-to-xml.cdataLabel")}</span>
            </label>
            <p className="tp-tool-hint">{tw("json-to-xml.cdataHint")}</p>
          </div>
        </div>
      }
    />
  );
}
