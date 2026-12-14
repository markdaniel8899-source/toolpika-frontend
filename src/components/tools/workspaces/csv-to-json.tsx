"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Braces } from "lucide-react";
import { PairWorkspace } from "./pair-workspace-ui";
import { SegmentedControl, ToggleSwitch, ToolBadge } from "@/components/tools/workspace-ui";
import {
  CSV_SAMPLE,
  convertCsvToJson,
  delimiterLabel,
  type CsvDelimiter,
  type CsvOutputShape,
} from "./csv-to-json.logic";

export default function CsvToJson() {
  const tw = useTranslations("tools");
  const [source, setSource] = useState("");
  const [delimiter, setDelimiter] = useState<CsvDelimiter | "auto">("auto");
  const [castTypes, setCastTypes] = useState(true);
  const [unflatten, setUnflatten] = useState(true);
  const [output, setOutput] = useState<CsvOutputShape>("objects");

  const result = useMemo(
    () =>
      source.trim()
        ? convertCsvToJson(source, { delimiter, castTypes, unflatten, output })
        : null,
    [source, delimiter, castTypes, unflatten, output],
  );

  const error = result?.error === "empty" ? tw("csv-to-json.errorEmpty") : undefined;

  return (
    <PairWorkspace
      slug="csv-to-json"
      title={tw("csv-to-json.title")}
      icon="Braces"
      sampleLabel={tw("csv-to-json.trySample")}
      resetLabel={tw("csv-to-json.clear")}
      onSample={() => setSource(CSV_SAMPLE)}
      onReset={() => setSource("")}
      inputLabel={tw("csv-to-json.inputLabel")}
      inputHint={tw("csv-to-json.inputHint")}
      inputValue={source}
      onInputChange={setSource}
      inputPlaceholder={tw("csv-to-json.inputPlaceholder")}
      outputLabel={tw("csv-to-json.outputLabel")}
      outputHint={tw("csv-to-json.outputHint")}
      outputCode={result?.json ?? ""}
      outputLanguage="json"
      outputFileName="data.json"
      outputMimeType="application/json"
      outputEmptyTitle={tw("csv-to-json.emptyTitle")}
      outputEmptyHint={tw("csv-to-json.emptyHint")}
      outputEmptyIcon={<Braces aria-hidden="true" />}
      notice={error}
      noticeTone="danger"
      outputFooter={
        result && !error ? (
          <div className="flex flex-wrap items-center gap-2">
            <ToolBadge tone="neutral">
              {tw("csv-to-json.rowsLabel")}: {result.rows}
            </ToolBadge>
            <ToolBadge tone="neutral">
              {tw("csv-to-json.columnsLabel")}: {result.columns}
            </ToolBadge>
            <ToolBadge tone="accent">{delimiterLabel(result.delimiter)}</ToolBadge>
          </div>
        ) : null
      }
      options={
        <div className="tp-tool-options-grid tp-tool-options-grid--two">
          <div className="tp-tool-group">
            <span className="tp-tool-group-title">{tw("csv-to-json.delimiterLabel")}</span>
            <SegmentedControl<CsvDelimiter | "auto">
              label={tw("csv-to-json.delimiterLabel")}
              value={delimiter}
              options={[
                { value: "auto", label: tw("csv-to-json.delimiterAuto") },
                { value: ",", label: tw("csv-to-json.delimiterComma") },
                { value: ";", label: tw("csv-to-json.delimiterSemicolon") },
                { value: "\t", label: tw("csv-to-json.delimiterTab") },
                { value: "|", label: tw("csv-to-json.delimiterPipe") },
              ]}
              onChange={setDelimiter}
            />
          </div>
          <div className="tp-tool-group">
            <span className="tp-tool-group-title">{tw("csv-to-json.shapeLabel")}</span>
            <SegmentedControl<CsvOutputShape>
              label={tw("csv-to-json.shapeLabel")}
              value={output}
              options={[
                { value: "objects", label: tw("csv-to-json.shapeObjects") },
                { value: "arrays", label: tw("csv-to-json.shapeArrays") },
              ]}
              onChange={setOutput}
            />
          </div>
          <div className="tp-tool-group tp-tool-group--flush">
            <ToggleSwitch
              id="csv-to-json-cast"
              label={tw("csv-to-json.castLabel")}
              checked={castTypes}
              onChange={() => setCastTypes((value) => !value)}
            />
            <p className="tp-tool-hint">{tw("csv-to-json.castHint")}</p>
          </div>
          <div className="tp-tool-group tp-tool-group--flush">
            <ToggleSwitch
              id="csv-to-json-unflatten"
              label={tw("csv-to-json.unflattenLabel")}
              checked={unflatten}
              onChange={() => setUnflatten((value) => !value)}
            />
            <p className="tp-tool-hint">{tw("csv-to-json.unflattenHint")}</p>
          </div>
        </div>
      }
    />
  );
}
