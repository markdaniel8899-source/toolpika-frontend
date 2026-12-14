"use client";

import { useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Wand2 } from "lucide-react";
import {
  CodeOutput,
  CopyButton,
  DownloadButton,
  ToolBadge,
  ToolEmpty,
  ToolPane,
  ToolShell,
} from "@/components/tools/workspace-ui";
import { SegmentedControl } from "@/components/tools/workspace-ui";
import {
  DEFAULT_OPTIONS,
  WHITESPACE_SAMPLE,
  cleanText,
  highlightHidden,
  type CleanerOptions,
} from "./whitespace-cleaner.logic";

type View = "cleaned" | "highlighted";

const OPTION_ROWS: { key: keyof CleanerOptions; label: string; hint: string }[] = [
  { key: "removeInvisible", label: "removeInvisibleLabel", hint: "removeInvisibleHint" },
  { key: "normaliseSpaces", label: "normaliseSpacesLabel", hint: "normaliseSpacesHint" },
  { key: "normaliseQuotes", label: "normaliseQuotesLabel", hint: "normaliseQuotesHint" },
  { key: "normalisePunctuation", label: "normalisePunctuationLabel", hint: "normalisePunctuationHint" },
  { key: "trimLineEnds", label: "trimLineEndsLabel", hint: "trimLineEndsHint" },
  { key: "trimLineStarts", label: "trimLineStartsLabel", hint: "trimLineStartsHint" },
  { key: "collapseBlankLines", label: "collapseBlankLinesLabel", hint: "collapseBlankLinesHint" },
  { key: "tabsToSpaces", label: "tabsToSpacesLabel", hint: "tabsToSpacesHint" },
];

export default function WhitespaceCleaner() {
  const tw = useTranslations("tools");
  const sourceRef = useRef<HTMLTextAreaElement | null>(null);
  const [source, setSource] = useState("");
  const [options, setOptions] = useState<CleanerOptions>(DEFAULT_OPTIONS);
  const [view, setView] = useState<View>("cleaned");

  const result = useMemo(() => cleanText(source, options), [source, options]);
  const highlighted = useMemo(() => highlightHidden(source), [source]);
  const output = view === "cleaned" ? result.text : highlighted;

  const toggle = (key: keyof CleanerOptions) => {
    setOptions((current) => ({ ...current, [key]: !current[key] }));
  };

  return (
    <ToolShell
      slug="whitespace-cleaner"
      title={tw("whitespace-cleaner.title")}
      icon="Wand2"
      sampleLabel={tw("whitespace-cleaner.trySample")}
      resetLabel={tw("whitespace-cleaner.clear")}
      onSample={() => {
        setSource(WHITESPACE_SAMPLE);
        sourceRef.current?.focus();
      }}
      onReset={() => {
        setSource("");
        sourceRef.current?.focus();
      }}
      ribbonNote={tw("whitespace-cleaner.privacyRibbon")}
      input={
        <ToolPane
          id="whitespace-cleaner-input-title"
          title={tw("whitespace-cleaner.inputLabel")}
          hint={tw("whitespace-cleaner.inputHint")}
          footer={
            source ? (
              <div className="flex flex-wrap items-center gap-2">
                <ToolBadge tone="neutral">
                  {tw("whitespace-cleaner.charsLabel")}: {source.length}
                </ToolBadge>
                {result.removed > 0 ? (
                  <ToolBadge tone="success">
                    {tw("whitespace-cleaner.removedLabel")}: {result.removed}
                  </ToolBadge>
                ) : null}
              </div>
            ) : null
          }
        >
          <textarea
            id="whitespace-cleaner-source"
            ref={sourceRef}
            value={source}
            onChange={(event) => setSource(event.target.value)}
            aria-label={tw("whitespace-cleaner.inputLabel")}
            placeholder={tw("whitespace-cleaner.inputPlaceholder")}
            spellCheck={false}
            dir="ltr"
            rows={12}
            className="tp-tool-editor scrollbar-thin !mt-2 !min-h-[240px]"
          />
        </ToolPane>
      }
      result={
        <ToolPane
          id="whitespace-cleaner-result-title"
          title={tw("whitespace-cleaner.outputLabel")}
          result
          actions={
            <>
              <CopyButton
                text={output}
                label={tw("whitespace-cleaner.copyLabel")}
                copiedLabel={tw("whitespace-cleaner.copiedLabel")}
              />
              <DownloadButton
                content={output || null}
                fileName="clean-text.txt"
                label={tw("whitespace-cleaner.downloadLabel")}
                variant="primary"
              />
            </>
          }
          footer={
            source ? (
              <div className="flex flex-wrap items-center gap-2">
                {result.trailingSpacesRemoved > 0 ? (
                  <ToolBadge tone="neutral">
                    {tw("whitespace-cleaner.trailingLabel")}: {result.trailingSpacesRemoved}
                  </ToolBadge>
                ) : null}
                {result.blankLinesRemoved > 0 ? (
                  <ToolBadge tone="neutral">
                    {tw("whitespace-cleaner.blankLinesLabel")}: {result.blankLinesRemoved}
                  </ToolBadge>
                ) : null}
                {result.tabsConverted > 0 ? (
                  <ToolBadge tone="neutral">
                    {tw("whitespace-cleaner.tabsLabel")}: {result.tabsConverted}
                  </ToolBadge>
                ) : null}
              </div>
            ) : null
          }
        >
          {!source ? (
            <ToolEmpty
              icon={<Wand2 className="h-5 w-5" aria-hidden="true" />}
              title={tw("whitespace-cleaner.emptyTitle")}
              hint={tw("whitespace-cleaner.emptyHint")}
            />
          ) : (
            <>
              {result.hits.length > 0 ? (
                <div className="mb-3 rounded-[10px] border border-[var(--border)] bg-[var(--bg)] p-3">
                  <span className="tp-tool-hint !block !mb-1.5">
                    {tw("whitespace-cleaner.hiddenLabel")}
                  </span>
                  <ul className="flex flex-col gap-1">
                    {result.hits.map((hit) => (
                      <li key={hit.code} className="flex flex-wrap items-center gap-2 text-[11.5px]">
                        <span className="tp-tool-pill">{hit.code}</span>
                        <span className="text-[var(--text)]">{hit.name}</span>
                        <span className="text-[var(--text-muted)]">x{hit.count}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              <CodeOutput
                code={output}
                language="text"
                label={tw("whitespace-cleaner.outputLabel")}
                fileName="clean-text.txt"
                mimeType="text/plain;charset=utf-8"
                downloadTone="primary"
                bodyClassName="scrollbar-thin"
              />
            </>
          )}
        </ToolPane>
      }
      tabs={
        <SegmentedControl<View>
          label={tw("whitespace-cleaner.viewLabel")}
          value={view}
          options={[
            { value: "cleaned", label: tw("whitespace-cleaner.viewCleaned") },
            { value: "highlighted", label: tw("whitespace-cleaner.viewHighlighted") },
          ]}
          onChange={setView}
        />
      }
      options={
        <div className="tp-tool-options-grid tp-tool-options-grid--two">
          {OPTION_ROWS.map((row) => (
            <div key={row.key} className="tp-tool-group tp-tool-group--flush">
              <label className="tp-tool-check" htmlFor={`whitespace-cleaner-${row.key}`}>
                <input
                  id={`whitespace-cleaner-${row.key}`}
                  type="checkbox"
                  checked={options[row.key]}
                  onChange={() => toggle(row.key)}
                />
                <span>{tw(`whitespace-cleaner.${row.label}`)}</span>
              </label>
              <p className="tp-tool-hint !mt-1">{tw(`whitespace-cleaner.${row.hint}`)}</p>
            </div>
          ))}
        </div>
      }
    />
  );
}
