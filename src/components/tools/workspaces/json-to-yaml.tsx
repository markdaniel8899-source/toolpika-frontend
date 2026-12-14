"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { FileText } from "lucide-react";
import { PairWorkspace } from "./pair-workspace-ui";
import { SegmentedControl, ToolBadge } from "@/components/tools/workspace-ui";
import {
  JSON_SAMPLE,
  toYaml,
  validateYaml,
  type YamlOptions,
} from "./json-to-yaml.logic";

export default function JsonToYaml() {
  const tw = useTranslations("tools");
  const [source, setSource] = useState("");
  const [indent, setIndent] = useState<2 | 4>(2);
  const [sortKeys, setSortKeys] = useState(false);
  const [blockScalars, setBlockScalars] = useState(true);

  const parsed = useMemo(() => {
    if (!source.trim()) return { error: "", yaml: "", keyCount: 0, validation: null };
    try {
      const value = JSON.parse(source) as unknown;
      const options: YamlOptions = { indent, sortKeys, blockScalars };
      const result = toYaml(value, options);
      return {
        error: "",
        yaml: result.yaml,
        keyCount: result.keyCount,
        validation: validateYaml(result.yaml),
      };
    } catch (error) {
      return {
        error: error instanceof Error ? error.message : tw("json-to-yaml.invalidJson"),
        yaml: "",
        keyCount: 0,
        validation: null,
      };
    }
  }, [source, indent, sortKeys, blockScalars, tw]);

  const yaml = parsed.yaml;
  const issue = parsed.validation?.issues[0];

  return (
    <PairWorkspace
      slug="json-to-yaml"
      title={tw("json-to-yaml.title")}
      icon="FileText"
      sampleLabel={tw("json-to-yaml.trySample")}
      resetLabel={tw("json-to-yaml.clear")}
      onSample={() => setSource(JSON_SAMPLE)}
      onReset={() => setSource("")}
      inputLabel={tw("json-to-yaml.inputLabel")}
      inputHint={tw("json-to-yaml.inputHint")}
      inputValue={source}
      onInputChange={setSource}
      inputPlaceholder={tw("json-to-yaml.inputPlaceholder")}
      outputLabel={tw("json-to-yaml.outputLabel")}
      outputHint={tw("json-to-yaml.outputHint")}
      outputCode={yaml}
      outputLanguage="yaml"
      outputFileName="data.yaml"
      outputMimeType="application/yaml"
      outputEmptyTitle={tw("json-to-yaml.emptyTitle")}
      outputEmptyHint={tw("json-to-yaml.emptyHint")}
      outputEmptyIcon={<FileText aria-hidden="true" />}
      notice={parsed.error || undefined}
      noticeTone="danger"
      outputFooter={
        yaml ? (
          <div className="flex flex-wrap items-center gap-2">
            <ToolBadge tone="success">{tw("json-to-yaml.validLabel")}</ToolBadge>
            <ToolBadge tone="neutral">
              {tw("json-to-yaml.keysLabel")}: {parsed.keyCount}
            </ToolBadge>
            <ToolBadge tone="neutral">{indent} {tw("json-to-yaml.spacesLabel")}</ToolBadge>
            {issue ? <ToolBadge tone="warning">{issue.message}</ToolBadge> : null}
          </div>
        ) : null
      }
      options={
        <div className="tp-tool-options-grid tp-tool-options-grid--two">
          <div className="tp-tool-group">
            <span className="tp-tool-group-title">{tw("json-to-yaml.indentLabel")}</span>
            <SegmentedControl<"2" | "4">
              label={tw("json-to-yaml.indentLabel")}
              value={String(indent) as "2" | "4"}
              options={[
                { value: "2", label: tw("json-to-yaml.indentTwo") },
                { value: "4", label: tw("json-to-yaml.indentFour") },
              ]}
              onChange={(value) => setIndent(value === "4" ? 4 : 2)}
            />
          </div>
          <div className="tp-tool-group tp-tool-group--flush">
            <label className="tp-check-row" htmlFor="json-to-yaml-sort">
              <input
                id="json-to-yaml-sort"
                type="checkbox"
                className="tp-checkbox"
                checked={sortKeys}
                onChange={(event) => setSortKeys(event.target.checked)}
              />
              <span className="tp-check-label">{tw("json-to-yaml.sortLabel")}</span>
            </label>
            <p className="tp-tool-hint">{tw("json-to-yaml.sortHint")}</p>
          </div>
          <div className="tp-tool-group tp-tool-group--flush">
            <label className="tp-check-row" htmlFor="json-to-yaml-block">
              <input
                id="json-to-yaml-block"
                type="checkbox"
                className="tp-checkbox"
                checked={blockScalars}
                onChange={(event) => setBlockScalars(event.target.checked)}
              />
              <span className="tp-check-label">{tw("json-to-yaml.blockLabel")}</span>
            </label>
            <p className="tp-tool-hint">{tw("json-to-yaml.blockHint")}</p>
          </div>
        </div>
      }
    />
  );
}
