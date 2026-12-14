"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Code } from "lucide-react";
import { PairWorkspace } from "./pair-workspace-ui";
import { SegmentedControl, ToolBadge } from "@/components/tools/workspace-ui";
import { JS_SAMPLE, beautifyJs, type BraceStyle } from "./js-beautifier.logic";

export default function JsBeautifier() {
  const tw = useTranslations("tools");
  const [source, setSource] = useState("");
  const [indent, setIndent] = useState<2 | 4>(2);
  const [braceStyle, setBraceStyle] = useState<BraceStyle>("same-line");
  const [unpackEscapes, setUnpackEscapes] = useState(false);

  const result = useMemo(
    () => (source.trim() ? beautifyJs(source, { indent, braceStyle, unpackEscapes }) : null),
    [source, indent, braceStyle, unpackEscapes],
  );

  return (
    <PairWorkspace
      slug="js-beautifier"
      title={tw("js-beautifier.title")}
      icon="Code"
      sampleLabel={tw("js-beautifier.trySample")}
      resetLabel={tw("js-beautifier.clear")}
      onSample={() => setSource(JS_SAMPLE)}
      onReset={() => setSource("")}
      inputLabel={tw("js-beautifier.inputLabel")}
      inputHint={tw("js-beautifier.inputHint")}
      inputValue={source}
      onInputChange={setSource}
      inputPlaceholder={tw("js-beautifier.inputPlaceholder")}
      outputLabel={tw("js-beautifier.outputLabel")}
      outputHint={tw("js-beautifier.outputHint")}
      outputCode={result?.code ?? ""}
      outputLanguage="js"
      outputFileName="beautified.js"
      outputMimeType="text/javascript"
      outputEmptyTitle={tw("js-beautifier.emptyTitle")}
      outputEmptyHint={tw("js-beautifier.emptyHint")}
      outputEmptyIcon={<Code aria-hidden="true" />}
      outputFooter={
        result ? (
          <div className="flex flex-wrap items-center gap-2">
            <ToolBadge tone="neutral">
              {tw("js-beautifier.fromLines")}: {result.originalLines}
            </ToolBadge>
            <ToolBadge tone="neutral">
              {tw("js-beautifier.toLines")}: {result.outputLines}
            </ToolBadge>
            <ToolBadge tone={result.expansion > 0 ? "warning" : "neutral"}>
              {result.expansion >= 0 ? "+" : ""}
              {result.expansion}% {tw("js-beautifier.expansionLabel")}
            </ToolBadge>
          </div>
        ) : null
      }
      options={
        <div className="tp-tool-options-grid tp-tool-options-grid--two">
          <div className="tp-tool-group">
            <span className="tp-tool-group-title">{tw("js-beautifier.indentLabel")}</span>
            <SegmentedControl<"2" | "4">
              label={tw("js-beautifier.indentLabel")}
              value={String(indent) as "2" | "4"}
              options={[
                { value: "2", label: tw("js-beautifier.indentTwo") },
                { value: "4", label: tw("js-beautifier.indentFour") },
              ]}
              onChange={(value) => setIndent(value === "4" ? 4 : 2)}
            />
          </div>
          <div className="tp-tool-group">
            <span className="tp-tool-group-title">{tw("js-beautifier.braceLabel")}</span>
            <SegmentedControl<BraceStyle>
              label={tw("js-beautifier.braceLabel")}
              value={braceStyle}
              options={[
                { value: "same-line", label: tw("js-beautifier.braceSameLine") },
                { value: "next-line", label: tw("js-beautifier.braceNextLine") },
              ]}
              onChange={setBraceStyle}
            />
          </div>
          <div className="tp-tool-group tp-tool-group--flush">
            <label className="tp-check-row" htmlFor="js-beautifier-unpack">
              <input
                id="js-beautifier-unpack"
                type="checkbox"
                className="tp-checkbox"
                checked={unpackEscapes}
                onChange={(event) => setUnpackEscapes(event.target.checked)}
              />
              <span className="tp-check-label">{tw("js-beautifier.unpackLabel")}</span>
            </label>
            <p className="tp-tool-hint">{tw("js-beautifier.unpackHint")}</p>
          </div>
        </div>
      }
    />
  );
}
