"use client";

import { useCallback, useEffect, useRef, useState, type ChangeEvent } from "react";
import { useTranslations } from "next-intl";
import { ToolBadge, ToolPane, ToolShell } from "../workspace-ui";
import { ImageMeta } from "../image-workspace-ui";
import {
  useStudioSource,
  StudioInput,
  StudioDrop,
  StudioStage,
  StudioSlider,
  StudioSwitch,
  StudioDownload,
  useFittedCanvas,
StudioControlRail,
} from "./image-studio-ui";
import {
  baseName,
  formatBytes,
  loadImage,
  newCanvas,
  toBlob,
  downloadBlob,
  makeZip,
  type ZipEntry,
} from "./image-studio-utils";
import { convertHeicToPng } from "./image-studio-heic";

type QueueItem = {
  id: string;
  name: string;
  image: HTMLImageElement;
  sourceBytes: number;
  meta: Record<string, string>;
};

type EncodedItem = { id: string; bytes: Uint8Array; size: number };

const HEIC_ACCEPT =
  "image/heic,image/heif,.heic,.heif,image/png,image/jpeg,image/webp,image/svg+xml,image/gif";

function isHeicFile(file: File) {
  return /\.hei[cf]$/iu.test(file.name) || /^image\/hei[cf]$/iu.test(file.type);
}

function metadataFor(name: string, file: File, image: HTMLImageElement): Record<string, string> {
  return {
    sourceFile: name,
    sourceType: file.type || "unknown",
    sourceBytes: String(file.size),
    decodedWidth: String(image.naturalWidth),
    decodedHeight: String(image.naturalHeight),
  };
}

export default function HeicToJpg() {
  const t = useTranslations("toolUi");
  const tw = useTranslations("tools");
  const studio = useStudioSource({
    id: "heic-to-jpg-file",
    sample: "photo",
    accept: HEIC_ACCEPT,
    maxBytes: 60 * 1024 * 1024,
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const urlsRef = useRef<string[]>([]);
  const seenRef = useRef<Set<string>>(new Set());
  const counterRef = useRef(0);

  const [items, setItems] = useState<QueueItem[]>([]);
  const [selected, setSelected] = useState("");
  const [encoded, setEncoded] = useState<EncodedItem[]>([]);
  const [encodedKey, setEncodedKey] = useState("");
  const [quality, setQuality] = useState(85);
  const [keepExif, setKeepExif] = useState(true);
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState("");

  useEffect(() => () => {
    urlsRef.current.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  const addItem = useCallback(async (file: File, name?: string) => {
    const url = URL.createObjectURL(file);
    urlsRef.current.push(url);
    try {
      const image = await loadImage(url);
      const id = `jpg-${++counterRef.current}`;
      const itemName = name ?? baseName(file.name);
      setItems((previous) => [
        ...previous,
        { id, name: itemName, image, sourceBytes: file.size, meta: metadataFor(itemName, file, image) },
      ]);
      setSelected(id);
    } catch {
      setLocalError("An image in the queue could not be decoded.");
    }
  }, []);

  const ingest = useCallback(
    async (files: File[]) => {
      if (files.length === 0) return;
      setBusy(true);
      setLocalError("");
      try {
        const prepared: { file: File; name: string }[] = [];
        for (const file of files) {
          const originalName = baseName(file.name);
          if (isHeicFile(file)) {
            const blobs = await convertHeicToPng(file);
            blobs.forEach((blob, index) => {
              const suffix = blobs.length > 1 ? `-${index + 1}` : "";
              prepared.push({
                file: new File([blob], `${originalName}${suffix}.png`, { type: "image/png" }),
                name: `${originalName}${suffix}`,
              });
            });
          } else {
            prepared.push({ file, name: originalName });
          }
        }
        if (prepared.length === 0) return;
        // The first prepared file goes through the shared controller so the stage
        // preview keeps using the single useStudioSource input.
        await studio.loadFile(prepared[0].file);
        for (const extra of prepared.slice(1)) await addItem(extra.file, extra.name);
      } catch {
        setLocalError(
          "This browser could not decode that HEIC file. Try Safari or another browser, or load a JPG/PNG copy.",
        );
      } finally {
        setBusy(false);
      }
    },
    [addItem, studio],
  );

  // Sample clicks (and any direct shared-input load) also need a queue entry.
  useEffect(() => {
    const source = studio.source;
    if (!source || seenRef.current.has(source.url)) return;
    seenRef.current.add(source.url);
    const id = `jpg-${++counterRef.current}`;
    const name = baseName(source.file.name);
    setItems((previous) => [
      ...previous,
      {
        id,
        name,
        image: source.image,
        sourceBytes: source.file.size,
        meta: metadataFor(name, source.file, source.image),
      },
    ]);
    setSelected(id);
  }, [studio.source]);

  const handleInputCapture = (event: ChangeEvent<HTMLDivElement>) => {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []);
    if (files.length === 0) return;
    event.stopPropagation();
    input.value = "";
    void ingest(files);
  };

  // Re-encode every queued image whenever quality changes.
  useEffect(() => {
    if (items.length === 0) return;
    let cancelled = false;
    const run = async () => {
      const next: EncodedItem[] = [];
      for (const item of items) {
        const canvas = newCanvas(item.image.naturalWidth, item.image.naturalHeight);
        const ctx = canvas.getContext("2d");
        if (!ctx) continue;
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(item.image, 0, 0);
        const blob = await toBlob(canvas, "image/jpeg", quality);
        if (cancelled) return;
        if (blob) next.push({ id: item.id, bytes: new Uint8Array(await blob.arrayBuffer()), size: blob.size });
      }
      if (!cancelled) setEncoded(next);
    };
    void run();
    return () => { cancelled = true; };
  }, [items, quality]);

  // The encoded payload belongs to the current queue and quality, so it is
  // discarded whenever either of them changes.
  const encodedKeyValue = `${items.map((item) => item.id).join(",")}|${quality}`;
  if (encodedKeyValue !== encodedKey) {
    setEncodedKey(encodedKeyValue);
    setEncoded([]);
  }

  useEffect(() => {
    const canvas = canvasRef.current;
    const item = items.find((entry) => entry.id === selected) ?? items[0];
    if (!canvas || !item) return;
    canvas.width = item.image.naturalWidth;
    canvas.height = item.image.naturalHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(item.image, 0, 0);
  }, [items, selected]);

  const signature = items.length
    ? `${selected}:${items.length}:${encoded.length}`
    : "empty";
  useFittedCanvas(canvasRef, signature);

  const reset = () => {
    studio.clear();
    urlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    urlsRef.current = [];
    seenRef.current.clear();
    setItems([]);
    setSelected("");
    setEncoded([]);
    setEncodedKey("");
    setQuality(85);
    setKeepExif(true);
    setBusy(false);
    setLocalError("");
  };

  const active = items.find((entry) => entry.id === selected) ?? items[0];
  const activeEncoded = encoded.find((entry) => entry.id === active?.id);

  const buildEntries = (): ZipEntry[] => encoded.map((entry) => {
    const item = items.find((candidate) => candidate.id === entry.id);
    return { name: `${item?.name ?? "image"}.jpg`, data: entry.bytes };
  });

  const handleDownload = () => {
    if (encoded.length === 0) return;
    const entries = buildEntries();
    if (keepExif) {
      entries.push({
        name: "exif.json",
        data: JSON.stringify(
          {
            tool: "Toolpika HEIC to JPG",
            note: "Canvas re-encoding cannot embed raw EXIF; recovered tags are listed per file.",
            files: items.map((item) => ({ name: `${item.name}.jpg`, ...item.meta })),
          },
          null,
          2,
        ),
      });
    }
    downloadBlob(makeZip(entries), `${baseName(active?.name ?? "images")}-jpg.zip`);
  };

  const handleDownloadOne = () => {
    if (!active || !activeEncoded) return;
    downloadBlob(
      new Blob([activeEncoded.bytes as BlobPart], { type: "image/jpeg" }),
      `${active.name}.jpg`,
    );
  };

  const decodeWarning = Boolean(studio.error || localError);

  return (
    <ToolShell
      slug="heic-to-jpg"
      title={tw("heic-to-jpg.title")}
      icon="Image"
      sampleLabel={tw("heic-to-jpg.trySample")}
      resetLabel={t("clear")}
      onSample={() => void studio.loadSample()}
      onReset={reset}
      bodyClassName="tp-image-body--7-5"
      ribbonNote={tw("heic-to-jpg.privacyRibbon")}
      input={
        <ToolPane
          id="heic-to-jpg-stage-title"
          title="Preview"
          actions={
            <ToolBadge tone={busy ? "accent" : "neutral"}>
              {busy ? "Converting…" : `${items.length} in queue`}
            </ToolBadge>
          }
        >
          <div onChangeCapture={handleInputCapture}>
            <StudioInput controller={studio} />
          </div>
          <StudioStage>
            {!studio.source ? (
              <StudioDrop
                controller={studio}
                title={t("dropImageHere")}
                hint="Drop HEIC/HEIF files, browse or press Ctrl+V to paste"
                badge="HEIC → JPG"
              />
            ) : (
              <canvas ref={canvasRef} className="max-w-full max-h-full object-contain" aria-label="Converted JPG preview" />
            )}
          </StudioStage>
          <div className="tp-studio-queue">
            {items.map((item) => {
              const done = encoded.some((entry) => entry.id === item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  className="tp-studio-queue-row"
                  aria-pressed={item.id === active?.id}
                  onClick={() => setSelected(item.id)}
                >
                  <span>{item.name}.jpg</span>
                  <span>{`${item.image.naturalWidth} × ${item.image.naturalHeight}`}</span>
                  <b>{done ? formatBytes(item.sourceBytes) : "…"}</b>
                </button>
              );
            })}
          </div>
          <ImageMeta parts={studio.source ? [
            { name: studio.source.file.name },
            `${studio.source.image.naturalWidth} × ${studio.source.image.naturalHeight}`,
            formatBytes(studio.source.file.size),
            `${items.length} in queue`,
          ] : []} />
          {decodeWarning ? (
            <ToolBadge tone="warning">
              HEIC decoding is unavailable in this browser. Try Safari or another browser, or load a JPG/PNG copy.
            </ToolBadge>
          ) : null}
          {studio.error || localError ? (
            <p className="tp-tool-error" role="alert">{studio.error || localError}</p>
          ) : null}
        </ToolPane>
      }
      result={
        <ToolPane id="heic-to-jpg-controls-title" title="">
          <StudioControlRail
            footer={
              <StudioDownload
                label={t("download")}
                disabled={!studio.source || encoded.length === 0}
                onClick={handleDownload}
              />
            }
          >
            <StudioSlider label={t("quality")} value={quality} min={40} max={100} unit="%" onChange={setQuality} />
            <StudioSwitch
              label="Keep EXIF metadata (sidecar in ZIP)"
              checked={keepExif}
              onChange={setKeepExif}
            />
            <p className="tp-tool-hint">Add more files to build a batch. Every conversion runs locally on this device.</p>
            <div className="tp-studio-field">
              <button
                type="button"
                className="tp-image-pill"
                disabled={!activeEncoded}
                onClick={handleDownloadOne}
              >
                Download selected JPG
              </button>
            </div>
          </StudioControlRail>
        </ToolPane>
      }
    />
  );
}
