"use client";

import { useCallback, useState } from "react";
import { Play } from "lucide-react";
import { runAutoblogPipeline } from "@/lib/api/backend";

export function PipelineRunButton() {
  const [isRunning, setIsRunning] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const run = useCallback(async () => {
    setIsRunning(true);
    setMessage(null);
    try {
      const result = await runAutoblogPipeline();
      if (result.error) {
        setMessage(`Error: ${result.error}`);
      } else if (result.published) {
        setMessage(`Published: ${result.tool_slug ?? "unknown"} (score ${result.score ?? "?"}/100)`);
      } else {
        setMessage(`Run finished: ${result.stage ?? "unknown"}`);
      }
    } catch (exc: unknown) {
      setMessage(`Failed: ${exc instanceof Error ? exc.message : String(exc)}`);
    } finally {
      setIsRunning(false);
    }
  }, []);

  return (
    <div className="flex flex-col items-end gap-2">
      <button
        type="button"
        disabled={isRunning}
        onClick={() => void run()}
        className="inline-flex items-center gap-2 rounded-lg border border-border px-3.5 py-2 text-sm font-medium text-foreground hover:bg-accent hover:text-accent-foreground disabled:opacity-50"
      >
        <Play className={`h-4 w-4 ${isRunning ? "animate-spin" : ""}`} aria-hidden="true" />
        {isRunning ? "Running..." : "Run Autoblog"}
      </button>
      {message ? (
        <span className="max-w-xs text-right text-[11px] leading-[1.4] text-muted-foreground">
          {message}
        </span>
      ) : null}
    </div>
  );
}
