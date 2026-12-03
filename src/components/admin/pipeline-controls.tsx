"use client";

import { useState, useCallback } from "react";
import { runAutoblogPipeline, runAutoblogDryRun, type AutoblogRunResult } from "@/lib/api/backend";

interface PipelineControlsProps {
  t: Record<string, string>;
}

export function PipelineControls({ t }: PipelineControlsProps) {
  const label = (key: string, fallback: string) => t[key] || fallback;
  const [status, setStatus] = useState<{
    lastRun: AutoblogRunResult | null;
    isRunning: boolean;
  }>({ lastRun: null, isRunning: false });
  const [error, setError] = useState<string | null>(null);

  const handleRunPipeline = useCallback(async () => {
    setError(null);
    setStatus((prev) => ({ ...prev, isRunning: true }));
    try {
      const result = await runAutoblogPipeline();
      setStatus((prev) => ({ ...prev, lastRun: result, isRunning: false }));
      if (result.error) {
        setError(result.error);
      }
    } catch (exc: unknown) {
      setStatus((prev) => ({ ...prev, isRunning: false }));
      setError(exc instanceof Error ? exc.message : "Pipeline run failed.");
    }
  }, []);

  const handleRunDryRun = useCallback(async () => {
    setError(null);
    setStatus((prev) => ({ ...prev, isRunning: true }));
    try {
      const result = await runAutoblogDryRun();
      setStatus((prev) => ({ ...prev, lastRun: result, isRunning: false }));
      if (result.error) {
        setError(result.error);
      }
    } catch (exc: unknown) {
      setStatus((prev) => ({ ...prev, isRunning: false }));
      setError(exc instanceof Error ? exc.message : "Dry run failed.");
    }
  }, []);

  return (
    <section className="mb-8 rounded-[14px] border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8 shadow-sm">
      <div className="mb-6 flex items-center justify-between">
        <h2 className="font-sans text-[16px] font-semibold tracking-[-0.02em] text-[var(--text)]">
          {label("pipelineStatus", "Pipeline Status")}
        </h2>
        <div className="flex gap-3">
          <button
            onClick={handleRunDryRun}
            disabled={status.isRunning}
            className="tp-admin-btn-secondary"
          >
            {status.isRunning ? label("running", "Running...") : label("dryRun", "Dry Run")}
          </button>
          <button
            onClick={handleRunPipeline}
            disabled={status.isRunning}
            className="tp-admin-btn"
          >
            {status.isRunning ? label("generating", "Generating...") : label("runPipeline", "Run Autoblog Pipeline")}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-[10px] border border-[var(--border)] bg-[var(--surface-2)] p-4">
          <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-[var(--muted)]">
            Tool Slug
          </p>
          <p className="mt-1 text-[13px] font-mono text-[var(--text)]">
            {status.lastRun?.tool_slug ?? "—"}
          </p>
        </div>
        <div className="rounded-[10px] border border-[var(--border)] bg-[var(--surface-2)] p-4">
          <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-[var(--muted)]">
            Quality Score
          </p>
          <p className="mt-1 text-[13px] font-bold text-[var(--text)]">
            {status.lastRun?.score != null ? `${status.lastRun.score}/100` : "—"}
          </p>
        </div>
        <div className="rounded-[10px] border border-[var(--border)] bg-[var(--surface-2)] p-4">
          <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-[var(--muted)]">
            Stage
          </p>
          <p className="mt-1 text-[11px] text-[var(--muted)]">
            {status.lastRun?.stage ?? "—"}
          </p>
        </div>
      </div>

      {status.lastRun && (
        <div className="mt-6 rounded-[10px] border border-[var(--border)] bg-[var(--surface-2)] p-4">
          <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-[var(--muted)] mb-2">
            Last Run Details
          </p>
          <div className="text-[12px] leading-[1.5] text-[var(--muted)]">
            <p>
              <span className="font-medium text-[var(--text)]">Published:</span>{" "}
              {status.lastRun.published ? "Yes" : "No"}
            </p>
            <p>
              <span className="font-medium text-[var(--text)]">Post ID:</span>{" "}
              {status.lastRun.post_id ?? "—"}
            </p>
            <p>
              <span className="font-medium text-[var(--text)]">Webhook:</span>{" "}
              {status.lastRun.webhook_triggered ? "Triggered" : "Not triggered"}
            </p>
          </div>
        </div>
      )}

      {error && (
        <div className="mt-4 rounded-[10px] border border-[color-mix(in_srgb,var(--danger)30%,var(--border))] bg-[color-mix(in_srgb,var(--danger)8%,var(--bg))] p-4">
          <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-[var(--danger)] mb-2">
            Pipeline Error
          </p>
          <p className="text-[12px] leading-[1.5] text-[var(--text)] break-words">
            {error}
          </p>
        </div>
      )}
    </section>
  );
}
