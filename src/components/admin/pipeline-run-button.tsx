"use client";

import { useCallback, useState } from "react";
import { LoaderCircle, Play } from "lucide-react";
import { runAutoblogPipeline } from "@/lib/api/backend";

export interface PipelineCopy {
  title: string;
  run: string;
  running: string;
  score: string;
  published: string;
  finished: string;
  error: string;
  failed: string;
}

export function PipelineRunButton({ copy }: { copy: PipelineCopy }) {
  const [isRunning, setIsRunning] = useState(false);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);

  const run = useCallback(async () => {
    setIsRunning(true);
    setMessage(null);
    try {
      const result = await runAutoblogPipeline();
      if (result.error) {
        setMessage({ text: result.error, error: true });
      } else if (result.published) {
        setMessage({
          text: `${copy.published}: ${result.tool_slug ?? "—"} · ${copy.score} ${result.score ?? "?"}/100`,
          error: false,
        });
      } else {
        setMessage({ text: `${copy.finished}: ${result.stage ?? "—"}`, error: false });
      }
    } catch (exc: unknown) {
      setMessage({
        text: `${copy.error}: ${exc instanceof Error ? exc.message : String(exc)}`,
        error: true,
      });
    } finally {
      setIsRunning(false);
    }
  }, [copy]);

  return (
    <div className="flex flex-col items-end gap-2">
      <button
        type="button"
        disabled={isRunning}
        onClick={() => void run()}
        className="ap-btn ap-btn--ghost"
        title={copy.title}
      >
        {isRunning ? (
          <LoaderCircle className="animate-spin" aria-hidden="true" />
        ) : (
          <Play aria-hidden="true" />
        )}
        {isRunning ? copy.running : copy.run}
      </button>
      {message ? (
        <span
          role="status"
          className={`max-w-xs text-right text-[11.5px] leading-snug ${message.error ? "text-[var(--ap-danger)]" : "text-[var(--ap-muted)]"}`}
        >
          {message.text}
        </span>
      ) : null}
    </div>
  );
}
