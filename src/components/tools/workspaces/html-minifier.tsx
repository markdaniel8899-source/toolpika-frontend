"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Code } from "lucide-react";
import { PairWorkspace } from "./pair-workspace-ui";
import { ToolBadge } from "@/components/tools/workspace-ui";
import { HTML_SAMPLE, minifyHtml } from "./html-minifier.logic";

export default function HtmlMinifier() {
  const tw = useTranslations("tools");
  const [source, setSource] = useState("");
  const [removeComments, setRemoveComments] = useState(true);
  const [collapseWhitespace, setCollapseWhitespace] = useState(true);
  const [minifyCss, setMinifyCss] = useState(true);
  const [minifyJs, setMinifyJs] = useState(true);

  const result = useMemo(
    () =>
      source.trim()
        ? minifyHtml(source, { removeComments, collapseWhitespace, minifyCss, minifyJs })
        : null,
    [source, removeComments, collapseWhitespace, minifyCss, minifyJs],
  );

  return (
    <PairWorkspace
      slug="html-minifier"
      title={tw("html-minifier.title")}
      icon="Code"
      sampleLabel={tw("html-minifier.trySample")}
      resetLabel={tw("html-minifier.clear")}
      onSample={() => setSource(HTML_SAMPLE)}
      onReset={() => setSource("")}
      inputLabel={tw("html-minifier.inputLabel")}
      inputHint={tw("html-minifier.inputHint")}
      inputValue={source}
      onInputChange={setSource}
      inputPlaceholder={tw("html-minifier.inputPlaceholder")}
      outputLabel={tw("html-minifier.outputLabel")}
      outputHint={tw("html-minifier.outputHint")}
      outputCode={result?.html ?? ""}
      outputLanguage="html"
      outputFileName="minified.html"
      outputMimeType="text/html"
      outputEmptyTitle={tw("html-minifier.emptyTitle")}
      outputEmptyHint={tw("html-minifier.emptyHint")}
      outputEmptyIcon={<Code aria-hidden="true" />}
      wrapOutput
      outputFooter={
        result ? (
          <div className="flex flex-wrap items-center gap-2">
            <ToolBadge tone="neutral">
              {tw("html-minifier.beforeLabel")}: {result.originalBytes} B
            </ToolBadge>
            <ToolBadge tone="neutral">
              {tw("html-minifier.afterLabel")}: {result.minifiedBytes} B
            </ToolBadge>
            <ToolBadge tone={result.savedBytes > 0 ? "success" : "neutral"}>
              {tw("html-minifier.savedLabel")}: {result.savedBytes} B ({result.savedPercent}%)
            </ToolBadge>
          </div>
        ) : null
      }
      options={
        <div className="tp-tool-options-grid tp-tool-options-grid--two">
          <div className="tp-tool-group tp-tool-group--flush">
            <label className="tp-check-row" htmlFor="html-minifier-comments">
              <input
                id="html-minifier-comments"
                type="checkbox"
                className="tp-checkbox"
                checked={removeComments}
                onChange={(event) => setRemoveComments(event.target.checked)}
              />
              <span className="tp-check-label">{tw("html-minifier.commentsLabel")}</span>
            </label>
            <p className="tp-tool-hint">{tw("html-minifier.commentsHint")}</p>
          </div>
          <div className="tp-tool-group tp-tool-group--flush">
            <label className="tp-check-row" htmlFor="html-minifier-whitespace">
              <input
                id="html-minifier-whitespace"
                type="checkbox"
                className="tp-checkbox"
                checked={collapseWhitespace}
                onChange={(event) => setCollapseWhitespace(event.target.checked)}
              />
              <span className="tp-check-label">{tw("html-minifier.whitespaceLabel")}</span>
            </label>
            <p className="tp-tool-hint">{tw("html-minifier.whitespaceHint")}</p>
          </div>
          <div className="tp-tool-group tp-tool-group--flush">
            <label className="tp-check-row" htmlFor="html-minifier-css">
              <input
                id="html-minifier-css"
                type="checkbox"
                className="tp-checkbox"
                checked={minifyCss}
                onChange={(event) => setMinifyCss(event.target.checked)}
              />
              <span className="tp-check-label">{tw("html-minifier.cssLabel")}</span>
            </label>
            <p className="tp-tool-hint">{tw("html-minifier.cssHint")}</p>
          </div>
          <div className="tp-tool-group tp-tool-group--flush">
            <label className="tp-check-row" htmlFor="html-minifier-js">
              <input
                id="html-minifier-js"
                type="checkbox"
                className="tp-checkbox"
                checked={minifyJs}
                onChange={(event) => setMinifyJs(event.target.checked)}
              />
              <span className="tp-check-label">{tw("html-minifier.jsLabel")}</span>
            </label>
            <p className="tp-tool-hint">{tw("html-minifier.jsHint")}</p>
          </div>
        </div>
      }
    />
  );
}
