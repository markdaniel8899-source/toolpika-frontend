"use client";

import { useCallback, useState } from "react";
import { Activity, Play } from "lucide-react";
import { runAutoblogPipeline, type AutoblogRunResult } from "@/lib/api/backend";

export function PipelineControls() {
  const [lastRun, setLastRun] = useState<AutoblogRunResult | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const execute = useCallback(async () => {
    setError(null);
    setIsRunning(true);
    try {
      const result = await runAutoblogPipeline();
      setLastRun(result);
      if (result.error) setError(result.error);
    } catch (exc: unknown) {
      setError(exc instanceof Error ? exc.message : "Pipeline run failed.");
    } finally {
      setIsRunning(false);
    }
  }, []);

  const state = isRunning ? "running" : error ? "error" : lastRun ? "ready" : "idle";
  const dot = {
    running: "bg-amber-500 animate-pulse",
    error: "bg-rose-500",
    ready: "bg-emerald-500",
    idle: "bg-slate-300",
  }[state];
  const stateLabel = {
    running: "Running",
    error: "Error",
    ready: "Ready",
    idle: "Ready",
  }[state];

  return (
    <section className="rounded-xl border border-border bg-background p-4 shadow-xs sm:p-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 flex-wrap items-center gap-x-5 gap-y-2">
          <div className="flex items-center gap-2">
            <div className="grid h-9 w-9 place-items-center rounded-lg bg-accent-50 text-accent-600">
              <Activity className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground">Autoblog Pipeline</p>
              <p className="text-[11px] text-muted-foreground">Local-first RAG content generation</p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <span className={`h-2 w-2 rounded-full ${dot}`} />
            {stateLabel}
          </span>

          {lastRun?.tool_slug ? (
            <span className="rounded-md bg-muted px-2 py-1 font-mono text-[11px] text-slate-700">
              {lastRun.tool_slug}
            </span>
          ) : null}

          {lastRun?.score != null ? (
            <span className="text-xs text-muted-foreground">
              Score <strong className="font-semibold text-foreground">{lastRun.score}/100</strong>
            </span>
          ) : null}

          <span className={`inline-flex items-center gap-1.5 text-xs ${lastRun?.webhook_triggered ? "text-emerald-600" : "text-slate-400"}`}>
            <span className={`h-1.5 w-1.5 rounded-full ${lastRun?.webhook_triggered ? "bg-emerald-500" : "bg-slate-300"}`} />
            {lastRun?.webhook_triggered ? "Synced" : "Pending"}
          </span>

          {lastRun?.published ? (
            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
              Published · {lastRun.post_id ? lastRun.post_id.slice(0, 8) : "yes"}
            </span>
          ) : null}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            disabled={isRunning}
            onClick={() => void execute()}
            className="inline-flex items-center gap-2 rounded-lg border border-border px-3.5 py-2 text-sm font-medium text-foreground hover:bg-accent hover:text-accent-foreground disabled:opacity-50"
          >
            <Play className={`h-4 w-4 ${isRunning ? "animate-spin" : ""}`} aria-hidden="true" />
            {isRunning ? "Running..." : "Run Autoblog"}
          </button>
        </div>
      </div>

      {error ? (
        <p className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
          {error}
        </p>
      ) : null}
    </section>
  );
}
