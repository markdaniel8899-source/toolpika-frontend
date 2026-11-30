"use client";

import { useState } from "react";
import { CALCULATOR_DRAWERS } from "@/lib/tools/calculator-chrome";

const LABELS: Record<string, string> = {
  "compound-interest-calculator": "View full year-by-year schedule",
  "loan-emi-calculator": "View amortisation",
  "gpa-calculator": "View course breakdown",
  "stopwatch-timer": "View split laps",
};

/** Optional expandable breakdown with a ratio bar and CSV export. */
export function CalculatorDetailDrawer({ slug }: { slug: string }) {
  const [open, setOpen] = useState(false);
  const data = CALCULATOR_DRAWERS[slug];
  if (!data) return null;

  const download = () => {
    const lines = data.rows.map((row) =>
      row.map((cell) => `"${cell.replace(/"/gu, '""')}"`).join(","),
    );
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${slug}-breakdown.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="tp-calc-drawer">
      <button type="button" className="tp-calc-drawer-toggle" onClick={() => setOpen(!open)} aria-expanded={open}>
        {LABELS[slug] ?? "View details"} {open ? "↑" : "↓"}
      </button>
      {open ? (
        <div className="tp-calc-drawer-body">
          <div className="tp-calc-drawer-head">
            <b>{data.title}</b>
            <button type="button" className="tp-calc-csv" onClick={download}>Download CSV</button>
          </div>
          <div className="tp-calc-ratio" aria-hidden="true">
            {data.ratios.map((ratio, index) => (
              <span key={ratio.label} className={`tp-calc-ratio-seg s${index}`} style={{ width: `${ratio.percent}%` }} />
            ))}
          </div>
          <div className="tp-calc-ratio-legend">
            {data.ratios.map((ratio, index) => (
              <span key={ratio.label}>
                <i className={`s${index}`} /> {ratio.label} <b>{ratio.percent}%</b>
              </span>
            ))}
          </div>
          <div className="tp-calc-drawer-scroll">
            <table>
              <thead>
                <tr>{data.rows[0].map((cell) => <th key={cell}>{cell}</th>)}</tr>
              </thead>
              <tbody>
                {data.rows.slice(1).map((row, index) => (
                  <tr key={index}>{row.map((cell, cellIndex) => <td key={cellIndex}>{cell}</td>)}</tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </div>
  );
}
