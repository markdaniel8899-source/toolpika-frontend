"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Database } from "lucide-react";
import { PairWorkspace } from "./pair-workspace-ui";
import { ToolBadge } from "@/components/tools/workspace-ui";
import { SQL_SAMPLE, minifySql } from "./sql-minifier.logic";

export default function SqlMinifier() {
  const tw = useTranslations("tools");
  const [source, setSource] = useState("");
  const [removeComments, setRemoveComments] = useState(true);
  const [singleLine, setSingleLine] = useState(true);

  const result = useMemo(
    () => (source.trim() ? minifySql(source, { removeComments, singleLine }) : null),
    [source, removeComments, singleLine],
  );

  return (
    <PairWorkspace
      slug="sql-minifier"
      title={tw("sql-minifier.title")}
      icon="Database"
      sampleLabel={tw("sql-minifier.trySample")}
      resetLabel={tw("sql-minifier.clear")}
      onSample={() => setSource(SQL_SAMPLE)}
      onReset={() => setSource("")}
      inputLabel={tw("sql-minifier.inputLabel")}
      inputHint={tw("sql-minifier.inputHint")}
      inputValue={source}
      onInputChange={setSource}
      inputPlaceholder={tw("sql-minifier.inputPlaceholder")}
      outputLabel={tw("sql-minifier.outputLabel")}
      outputHint={tw("sql-minifier.outputHint")}
      outputCode={result?.sql ?? ""}
      outputLanguage="sql"
      outputFileName="query.sql"
      outputMimeType="application/sql"
      outputEmptyTitle={tw("sql-minifier.emptyTitle")}
      outputEmptyHint={tw("sql-minifier.emptyHint")}
      outputEmptyIcon={<Database aria-hidden="true" />}
      wrapOutput
      outputFooter={
        result ? (
          <div className="flex flex-wrap items-center gap-2">
            <ToolBadge tone="neutral">
              {tw("sql-minifier.beforeLabel")}: {result.originalBytes} B
            </ToolBadge>
            <ToolBadge tone="neutral">
              {tw("sql-minifier.afterLabel")}: {result.minifiedBytes} B
            </ToolBadge>
            <ToolBadge tone={result.savedBytes > 0 ? "success" : "neutral"}>
              {tw("sql-minifier.savedLabel")}: {result.savedBytes} B ({result.savedPercent}%)
            </ToolBadge>
          </div>
        ) : null
      }
      options={
        <div className="tp-tool-options-grid tp-tool-options-grid--two">
          <div className="tp-tool-group tp-tool-group--flush">
            <label className="tp-check-row" htmlFor="sql-minifier-comments">
              <input
                id="sql-minifier-comments"
                type="checkbox"
                className="tp-checkbox"
                checked={removeComments}
                onChange={(event) => setRemoveComments(event.target.checked)}
              />
              <span className="tp-check-label">{tw("sql-minifier.commentsLabel")}</span>
            </label>
            <p className="tp-tool-hint">{tw("sql-minifier.commentsHint")}</p>
          </div>
          <div className="tp-tool-group tp-tool-group--flush">
            <label className="tp-check-row" htmlFor="sql-minifier-single">
              <input
                id="sql-minifier-single"
                type="checkbox"
                className="tp-checkbox"
                checked={singleLine}
                onChange={(event) => setSingleLine(event.target.checked)}
              />
              <span className="tp-check-label">{tw("sql-minifier.singleLineLabel")}</span>
            </label>
            <p className="tp-tool-hint">{tw("sql-minifier.singleLineHint")}</p>
          </div>
        </div>
      }
    />
  );
}
