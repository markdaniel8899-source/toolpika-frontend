"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Grid3X3 } from "lucide-react";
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
  emptyGrid,
  gridSize,
  parseDelimited,
  toAscii,
  toHtml,
  toMarkdown,
  type CellAlign,
  type TableGrid,
} from "./markdown-table-generator.logic";

type ExportFormat = "markdown" | "html" | "ascii";

const ALIGN_OPTIONS: { value: CellAlign | "default"; label: string }[] = [
  { value: "default", label: "-" },
  { value: "left", label: "<" },
  { value: "center", label: "^" },
  { value: "right", label: ">" },
];

export default function MarkdownTableGenerator() {
  const tw = useTranslations("tools");
  const [grid, setGrid] = useState<TableGrid>(emptyGrid);
  const [format, setFormat] = useState<ExportFormat>("markdown");
  const [importText, setImportText] = useState("");

  const size = useMemo(() => gridSize(grid), [grid]);
  const output = useMemo(() => {
    if (format === "markdown") return toMarkdown(grid);
    if (format === "html") return toHtml(grid);
    return toAscii(grid);
  }, [format, grid]);

  const updateCell = (row: number, column: number, value: string) => {
    setGrid((current) => {
      const rows = current.rows.map((entry, rowIndex) =>
        rowIndex === row ? entry.map((cell, cellIndex) => (cellIndex === column ? value : cell)) : entry,
      );
      return { ...current, rows };
    });
  };

  const updateAlign = (column: number, value: CellAlign | "default") => {
    setGrid((current) => {
      const aligns = current.aligns.map((entry, index) =>
        index === column ? (value === "default" ? null : value) : entry,
      );
      return { ...current, aligns };
    });
  };

  const addRow = () => {
    setGrid((current) => ({
      ...current,
      rows: [...current.rows, new Array(current.aligns.length).fill("")],
    }));
  };

  const removeRow = (index: number) => {
    setGrid((current) => ({
      ...current,
      rows: current.rows.filter((_, rowIndex) => rowIndex !== index),
    }));
  };

  const addColumn = () => {
    setGrid((current) => ({
      rows: current.rows.map((row) => [...row, ""]),
      aligns: [...current.aligns, null],
    }));
  };

  const removeColumn = (index: number) => {
    setGrid((current) => ({
      rows: current.rows.map((row) => row.filter((_, cellIndex) => cellIndex !== index)),
      aligns: current.aligns.filter((_, alignIndex) => alignIndex !== index),
    }));
  };

  const importText_ = () => {
    const rows = parseDelimited(importText);
    if (rows.length === 0) return;
    setGrid({ rows, aligns: rows[0]?.map(() => null) ?? [] });
  };

  return (
    <ToolShell
      slug="markdown-table-generator"
      title={tw("markdown-table-generator.title")}
      icon="Grid3X3"
      sampleLabel={tw("markdown-table-generator.trySample")}
      resetLabel={tw("markdown-table-generator.clear")}
      onSample={() => {
        setGrid({
          rows: [
            ["Plan", "Monthly cost", "Users"],
            ["Starter", "$12", "1,000"],
            ["Team", "$39", "10,000"],
            ["Business", "$99", "50,000"],
          ],
          aligns: [null, "right", "right"],
        });
        setImportText("Plan,Monthly cost,Users\nStarter,$12,1,000");
      }}
      onReset={() => {
        setGrid(emptyGrid());
        setImportText("");
      }}
      ribbonNote={tw("markdown-table-generator.privacyRibbon")}
      bodyClassName="tp-tool-body--full"
      input={
        <ToolPane
          id="markdown-table-generator-input-title"
          title={tw("markdown-table-generator.inputLabel")}
          hint={tw("markdown-table-generator.inputHint")}
          footer={
            <div className="flex flex-wrap items-center gap-2">
              <ToolBadge tone="neutral">
                {size.rows} {tw("markdown-table-generator.rowsLabel")}
              </ToolBadge>
              <ToolBadge tone="neutral">
                {size.columns} {tw("markdown-table-generator.columnsLabel")}
              </ToolBadge>
            </div>
          }
        >
          <div className="mt-2 overflow-x-auto scrollbar-thin">
            <table className="w-full border-collapse text-[12px]">
              <thead>
                <tr>
                  {grid.aligns.map((align, column) => (
                    <th key={column} className="border border-[var(--border)] p-1.5 text-left align-top">
                      <select
                        value={align ?? "default"}
                        onChange={(event) =>
                          updateAlign(column, event.target.value as CellAlign | "default")
                        }
                        aria-label={tw("markdown-table-generator.alignLabel")}
                        className="tp-tool-select w-full"
                      >
                        {ALIGN_OPTIONS.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className="mt-1 text-[10px] font-semibold text-[var(--danger)]"
                        onClick={() => removeColumn(column)}
                      >
                        {tw("markdown-table-generator.removeColumnLabel")}
                      </button>
                    </th>
                  ))}
                  <th className="border border-[var(--border)] p-1.5">
                    <button
                      type="button"
                      className="text-[10px] font-semibold text-[var(--accent)]"
                      onClick={addColumn}
                    >
                      {tw("markdown-table-generator.addColumnLabel")}
                    </button>
                  </th>
                </tr>
              </thead>
              <tbody>
                {grid.rows.map((row, rowIndex) => (
                  <tr key={rowIndex}>
                    {row.map((cell, column) => (
                      <td key={column} className="border border-[var(--border)] p-0.5">
                        <input
                          type="text"
                          value={cell}
                          onChange={(event) => updateCell(rowIndex, column, event.target.value)}
                          aria-label={`${tw("markdown-table-generator.cellLabel")} ${rowIndex + 1}-${column + 1}`}
                          className="w-full bg-transparent px-1.5 py-1 text-[12px] text-[var(--text)] outline-none"
                        />
                      </td>
                    ))}
                    <td className="border border-[var(--border)] p-0.5">
                      {rowIndex > 0 ? (
                        <button
                          type="button"
                          className="px-1 text-[10px] font-semibold text-[var(--danger)]"
                          onClick={() => removeRow(rowIndex)}
                        >
                          {tw("markdown-table-generator.removeRowLabel")}
                        </button>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="tp-btn tp-btn-ghost"
              onClick={addRow}
            >
              {tw("markdown-table-generator.addRowLabel")}
            </button>
          </div>

          <div className="mt-4">
            <label className="tp-tool-label" htmlFor="markdown-table-generator-import">
              {tw("markdown-table-generator.importLabel")}
            </label>
            <textarea
              id="markdown-table-generator-import"
              value={importText}
              onChange={(event) => setImportText(event.target.value)}
              aria-label={tw("markdown-table-generator.importLabel")}
              placeholder={tw("markdown-table-generator.importPlaceholder")}
              spellCheck={false}
              dir="ltr"
              rows={5}
              className="tp-tool-editor scrollbar-thin !mt-1 !min-h-[110px]"
            />
            <div className="mt-2">
              <button type="button" className="tp-btn tp-btn-ghost" onClick={importText_}>
                {tw("markdown-table-generator.importButtonLabel")}
              </button>
            </div>
          </div>
        </ToolPane>
      }
      result={
        <ToolPane
          id="markdown-table-generator-result-title"
          title={tw("markdown-table-generator.outputLabel")}
          result
          actions={
            <>
              <CopyButton
                text={output}
                label={tw("markdown-table-generator.copyLabel")}
                copiedLabel={tw("markdown-table-generator.copiedLabel")}
              />
              <DownloadButton
                content={output || null}
                fileName={
                  format === "html" ? "table.html" : format === "ascii" ? "table.txt" : "table.md"
                }
                label={tw("markdown-table-generator.downloadLabel")}
                variant="primary"
              />
            </>
          }
        >
          {output ? (
            <CodeOutput
              code={output}
              language={format === "html" ? "html" : "text"}
              label={tw("markdown-table-generator.outputLabel")}
              fileName={format === "html" ? "table.html" : "table.md"}
              mimeType={format === "html" ? "text/html;charset=utf-8" : "text/plain;charset=utf-8"}
              downloadTone="primary"
              bodyClassName="scrollbar-thin"
            />
          ) : (
            <ToolEmpty
              icon={<Grid3X3 className="h-5 w-5" aria-hidden="true" />}
              title={tw("markdown-table-generator.emptyTitle")}
              hint={tw("markdown-table-generator.emptyHint")}
            />
          )}
        </ToolPane>
      }
      tabs={
        <SegmentedControl<ExportFormat>
          label={tw("markdown-table-generator.formatLabel")}
          value={format}
          options={[
            { value: "markdown", label: tw("markdown-table-generator.formatMarkdown") },
            { value: "html", label: tw("markdown-table-generator.formatHtml") },
            { value: "ascii", label: tw("markdown-table-generator.formatAscii") },
          ]}
          onChange={setFormat}
        />
      }
    />
  );
}
