"use client";

import { useRef, type ReactNode, type RefObject } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { CodeOutput, ToolEmpty, ToolPane, ToolShell } from "@/components/tools/workspace-ui";
import type { CodeLanguage } from "@/lib/tools/code-highlight";

/**
 * Shared shell for the text-in / code-out workspaces.
 *
 * Every reverse and pair tool in the library has the same anatomy: a paste
 * target on the left, a read-only result with copy and download on the right,
 * and an options tray underneath. Building that shell once keeps the cards
 * identical and leaves each tool free to focus on its own logic.
 */
export function PairWorkspace({
  slug,
  title,
  icon,
  sampleLabel,
  resetLabel,
  onSample,
  onReset,
  inputLabel,
  inputHint,
  inputValue,
  onInputChange,
  inputPlaceholder,
  inputRef: externalInputRef,
  outputLabel,
  outputHint,
  outputCode,
  outputLanguage = "text",
  outputFileName,
  outputMimeType,
  outputEmptyTitle,
  outputEmptyHint,
  outputEmptyIcon,
  outputActions,
  outputChildren,
  outputFooter,
  inputFooter,
  options,
  optionsAbove = false,
  tabs,
  ribbonNote,
  notice,
  noticeTone = "warning",
  bodyClassName = "tp-image-body--6-6",
  wrapOutput = false,
}: {
  slug: string;
  title: string;
  icon: string;
  sampleLabel: string;
  resetLabel: string;
  onSample: () => void;
  onReset: () => void;
  inputLabel: string;
  inputHint?: string;
  inputValue: string;
  onInputChange: (value: string) => void;
  inputPlaceholder?: string;
  inputRef?: RefObject<HTMLTextAreaElement | null>;
  outputLabel: string;
  outputHint?: string;
  outputCode: string;
  outputLanguage?: CodeLanguage;
  outputFileName: string;
  outputMimeType?: string;
  outputEmptyTitle: string;
  outputEmptyHint: string;
  outputEmptyIcon?: ReactNode;
  outputActions?: ReactNode;
  outputChildren?: ReactNode;
  outputFooter?: ReactNode;
  inputFooter?: ReactNode;
  options?: ReactNode;
  /** Keep the controls above the panes so the output stays visible. */
  optionsAbove?: boolean;
  tabs?: ReactNode;
  ribbonNote?: string;
  notice?: string;
  noticeTone?: "warning" | "danger";
  bodyClassName?: string;
  wrapOutput?: boolean;
}) {
  const tUi = useTranslations("toolUi");
  const localRef = useRef<HTMLTextAreaElement | null>(null);
  const inputRef = externalInputRef ?? localRef;

  const pasteFromClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) onInputChange(text);
    } catch {
      // Clipboard access can be blocked; the textarea stays editable.
    }
  };

  return (
    <ToolShell
      slug={slug}
      title={title}
      icon={icon}
      sampleLabel={sampleLabel}
      resetLabel={resetLabel}
      onSample={onSample}
      onReset={onReset}
      ribbonNote={ribbonNote}
      notice={notice}
      noticeTone={noticeTone}
      tabs={tabs}
      bodyClassName={bodyClassName}
      input={
        <ToolPane
          id={`${slug}-input-title`}
          title={inputLabel}
          hint={inputHint}
          actions={
            <Button type="button" variant="secondary" size="sm" onClick={() => void pasteFromClipboard()}>
              {tUi("pasteText")}
            </Button>
          }
          footer={inputFooter}
        >
          <textarea
            ref={inputRef}
            value={inputValue}
            onChange={(event) => onInputChange(event.target.value)}
            placeholder={inputPlaceholder}
            aria-label={inputLabel}
            spellCheck={false}
            dir="ltr"
            className="tp-tool-editor scrollbar-thin"
            style={{ minHeight: 340 }}
          />
        </ToolPane>
      }
      result={
        <ToolPane
          id={`${slug}-output-title`}
          title={outputLabel}
          hint={outputHint}
          result
          actions={outputActions}
          footer={outputFooter}
        >
          {outputCode ? (
            <>
              {outputChildren}
              <CodeOutput
                code={outputCode}
                language={outputLanguage}
                label={outputLabel}
                fileName={outputFileName}
                mimeType={outputMimeType}
                downloadTone="primary"
                bodyClassName="scrollbar-thin"
                wrap={wrapOutput}
              />
            </>
          ) : (
            <ToolEmpty
              icon={outputEmptyIcon}
              title={outputEmptyTitle}
              hint={outputEmptyHint}
            />
          )}
        </ToolPane>
      }
      options={options}
      optionsAbove={optionsAbove}
    />
  );
}
