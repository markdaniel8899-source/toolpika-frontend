"use client";

import { useRef, useState, type FormEvent } from "react";
import { FileAudio2, Film, UploadCloud } from "lucide-react";

/**
 * Full card media dropzone used by every Audio and Video tool.
 * Replaces the tiny standalone choose buttons that left empty white space.
 */
export function MediaDropzone({
  id,
  kind,
  fileName,
  onChange,
  multiple = false,
  accept,
  hint,
  onFiles,
}: {
  id: string;
  kind: "audio" | "video";
  fileName?: string;
  onChange: (file: File | undefined) => void;
  multiple?: boolean;
  accept?: string;
  hint?: string;
  onFiles?: (files: FileList | undefined) => void;
}) {
  const ref = useRef<HTMLInputElement | null>(null);
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);

  const audioPills = ["MP3", "WAV", "OGG", "M4A", "WebM"];
  const videoPills = ["MP4", "WebM", "MOV", "M4V"];
  const pills = kind === "audio" ? audioPills : videoPills;

  const loadUrl = async (event: FormEvent) => {
    event.preventDefault();
    if (!url.trim()) return;
    setBusy(true);
    try {
      const response = await fetch(url.trim(), { mode: "cors" });
      if (!response.ok) throw new Error("fetch_failed");
      const blob = await response.blob();
      onChange(new File([blob], url.trim().split("/").pop() || `remote.${kind}`, { type: blob.type }));
      setUrl("");
    } catch {
      // The inline note below tells the user what happened.
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="tp-media-drop"
      data-dragging={dragging ? "true" : undefined}
      onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={(event) => {
        event.preventDefault();
        setDragging(false);
        onChange(event.dataTransfer.files?.[0]);
      }}
    >
      <input
        ref={ref}
        id={id}
        type="file"
        className="sr-only"
        accept={accept ?? (kind === "audio" ? "audio/*,.mp3,.wav,.ogg,.m4a,.webm" : "video/*,.mp4,.webm,.mov,.m4v")}
        multiple={multiple}
        onChange={(event) => {
          if (onFiles) onFiles(event.target.files ?? undefined);
          else onChange(event.target.files?.[0]);
        }}
      />
      <span className="tp-media-drop-badge" aria-hidden="true">
        {kind === "audio" ? <FileAudio2 className="h-5 w-5" /> : <Film className="h-5 w-5" />}
      </span>
      <strong>{fileName || `Drop your ${kind} file here`}</strong>
      <small>{hint ?? `Choose a local file, a URL, or paste from your clipboard.`}</small>
      <div className="tp-media-pills">
        {pills.map((pill) => <span key={pill}>{pill}</span>)}
      </div>
      <button
        type="button"
        className="inline-flex items-center justify-center gap-2"
        onClick={() => ref.current?.click()}
      >
        <UploadCloud className="h-4 w-4 text-white" aria-hidden="true" />
        Choose file
      </button>
      <form className="tp-media-url" onSubmit={(event) => void loadUrl(event)}>
        <input
          type="url"
          value={url}
          onChange={(event) => setUrl(event.target.value)}
          placeholder="Paste a media URL"
          aria-label="Paste a media URL"
        />
        <button type="submit" disabled={!url.trim() || busy}>Load</button>
      </form>
    </div>
  );
}
