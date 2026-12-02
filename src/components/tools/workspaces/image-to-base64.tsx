"use client";

import { useEffect, useMemo, useRef, useState, type ChangeEvent, type DragEvent as ReactDragEvent } from "react";
import { useTranslations } from "next-intl";
import { Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CopyButton, DownloadButton, ToolBadge, ToolPane, ToolShell } from "../workspace-ui";
import { ImageMeta } from "../image-workspace-ui";
import {
  MAX_FILE_BYTES,
  SIZE_WARNING_BYTES,
  altFromFileName,
  cssSnippet,
  extensionForMime,
  formatBytes,
  htmlSnippet,
  mimeFromType,
  parseDataUrl,
  parseFileName,
} from "./image-to-base64.logic";

interface SourceImage {
  name: string;
  mime: string;
  size: number;
  dataUrl: string;
}

interface DecodedImage {
  url: string;
  blob: Blob;
  name: string;
  size: number;
  mime: string;
}

type ImageErrorCode = "unsupported" | "tooLarge" | "readFailed" | "decodeFailed";
type ConversionMode = "encode" | "decode";
type SnippetTab = "data" | "raw" | "css" | "html";

export default function ImageToBase64() {
  const t = useTranslations("toolUi");
  const tw = useTranslations("tools");

  const [mode, setMode] = useState<ConversionMode>("encode");
  const [source, setSource] = useState<SourceImage | null>(null);
  const [pasted, setPasted] = useState("");
  const [decoded, setDecoded] = useState<DecodedImage | null>(null);
  const [tab, setTab] = useState<SnippetTab>("data");
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [errorCode, setErrorCode] = useState<ImageErrorCode | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const decodedUrlRef = useRef<string | null>(null);

  useEffect(() => () => {
    if (decodedUrlRef.current) URL.revokeObjectURL(decodedUrlRef.current);
  }, []);

  const snippets = useMemo(() => {
    const data = mode === "encode" ? (source?.dataUrl ?? "") : pasted;
    if (!data) return { data: "", raw: "", css: "", html: "" };
    return {
      data,
      raw: data.includes(",") ? data.slice(data.indexOf(",") + 1) : data.replace(/\s/gu, ""),
      css: cssSnippet(data),
      html: htmlSnippet(data, altFromFileName(source?.name ?? "image", tw("image-to-base64.defaultAlt"))),
    };
  }, [source, pasted, mode, tw]);

  const activeSnippet = snippets[tab];
  const activeLabel = tab === "data"
    ? tw("image-to-base64.dataTitle")
    : tab === "raw"
      ? "Raw Base64"
      : tab === "css"
        ? tw("image-to-base64.cssTitle")
        : tw("image-to-base64.htmlTitle");

  const handleFile = (candidate: File | undefined) => {
    if (!candidate) return;
    const mime = mimeFromType(candidate.type);
    if (!mime) {
      setErrorCode("unsupported");
      return;
    }
    if (candidate.size > MAX_FILE_BYTES) {
      setErrorCode("tooLarge");
      return;
    }
    setErrorCode(null);
    setBusy(true);
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result ?? "");
      setSource({ name: candidate.name, mime, size: candidate.size, dataUrl });
      setPasted(dataUrl);
      setDecoded(null);
      setBusy(false);
    };
    reader.onerror = () => {
      setErrorCode("readFailed");
      setBusy(false);
    };
    reader.readAsDataURL(candidate);
  };

  const decodeFrom = (value: string) => {
    setPasted(value);
    const parsed = parseDataUrl(value);
    if (!parsed) {
      setErrorCode(value.trim() ? "decodeFailed" : null);
      setDecoded(null);
      return;
    }
    setErrorCode(null);
    try {
      const binary = atob(parsed.base64);
      const bytes = new Uint8Array(binary.length);
      for (let index = 0; index < binary.length; index += 1) {
        bytes[index] = binary.charCodeAt(index);
      }
      const blob = new Blob([bytes], { type: parsed.mime });
      const url = URL.createObjectURL(blob);
      if (decodedUrlRef.current) URL.revokeObjectURL(decodedUrlRef.current);
      decodedUrlRef.current = url;
      const name = source
        ? `decoded-${parseFileName(source.name).base || tw("image-to-base64.defaultFileName")}.${extensionForMime(parsed.mime)}`
        : `${tw("image-to-base64.defaultFileName")}-decoded.${extensionForMime(parsed.mime)}`;
      setDecoded({ url, blob, name, size: blob.size, mime: parsed.mime });
    } catch {
      setErrorCode("decodeFailed");
      setDecoded(null);
    }
  };

  const handleSample = () => {
    const canvas = document.createElement("canvas");
    canvas.width = 320;
    canvas.height = 200;
    const context = canvas.getContext("2d");
    if (!context) return;
    const gradient = context.createLinearGradient(0, 0, 320, 200);
    gradient.addColorStop(0, "#5b4bff");
    gradient.addColorStop(1, "#8a7cff");
    context.fillStyle = gradient;
    context.fillRect(0, 0, 320, 200);
    context.fillStyle = "#ffffff";
    context.font = "600 22px sans-serif";
    context.fillText("Toolpika sample", 28, 110);
    if (mode === "encode") {
      canvas.toBlob((blob) => {
        if (blob) handleFile(new File([blob], "toolpika-sample.png", { type: "image/png" }));
      }, "image/png");
    } else {
      decodeFrom(canvas.toDataURL("image/png"));
    }
  };

  const handleReset = () => {
    setSource(null);
    setPasted("");
    setDecoded(null);
    setTab("data");
    setErrorCode(null);
    setDragging(false);
    if (decodedUrlRef.current) {
      URL.revokeObjectURL(decodedUrlRef.current);
      decodedUrlRef.current = null;
    }
  };

  const errorMessage = errorCode
    ? errorCode === "unsupported"
      ? tw("image-to-base64.errorUnsupported")
      : errorCode === "tooLarge"
        ? tw("image-to-base64.errorTooLarge")
        : errorCode === "readFailed"
          ? tw("image-to-base64.errorRead")
          : tw("image-to-base64.errorDecode")
    : "";

  const dropHandlers = {
    onDragOver: (event: ReactDragEvent<HTMLDivElement>) => { event.preventDefault(); setDragging(true); },
    onDragLeave: () => setDragging(false),
    onDrop: (event: ReactDragEvent<HTMLDivElement>) => {
      event.preventDefault();
      setDragging(false);
      handleFile(event.dataTransfer.files[0]);
    },
  };

  const handleInput = (event: ChangeEvent<HTMLInputElement>) => {
    handleFile(event.target.files?.[0]);
    event.target.value = "";
  };

  const previewSrc = mode === "encode" ? source?.dataUrl : decoded?.url;
  const metaParts = mode === "encode" && source
    ? [{ name: source.name }, source.mime, formatBytes(source.size)]
    : mode === "decode" && decoded
      ? [{ name: decoded.name }, decoded.mime, formatBytes(decoded.size)]
      : [];

  return (
    <ToolShell
      slug="image-to-base64"
      title={tw("image-to-base64.title")}
      icon="Code"
      sampleLabel={tw("image-to-base64.trySample")}
      resetLabel={t("clear")}
      onSample={handleSample}
      onReset={handleReset}
      bodyClassName="tp-image-body--5-7"
      ribbonNote={tw("image-to-base64.privacyRibbon")}
      notice={errorMessage || undefined}
      noticeTone="danger"
      options={
        <div className="tp-tool-segment" role="tablist" aria-label={tw("image-to-base64.modeLabel")}>
          {([
            { value: "encode" as const, label: tw("image-to-base64.modeEncode") },
            { value: "decode" as const, label: tw("image-to-base64.modeDecode") },
          ]).map((item) => (
            <button key={item.value} type="button" role="tab" aria-selected={mode === item.value} onClick={() => setMode(item.value)}>
              {item.label}
            </button>
          ))}
        </div>
      }
      input={
        <ToolPane
          id="base64-source-title"
          title={mode === "encode" ? tw("image-to-base64.sourceTitle") : tw("image-to-base64.decodeTitle")}
          actions={<ToolBadge tone={busy ? "accent" : "neutral"}>{busy ? t("encoding") : t("ready")}</ToolBadge>}
        >
          {mode === "encode" ? (
            <>
              {!source ? (
                <div className="tp-tool-drop" data-dragging={dragging ? "true" : undefined} {...dropHandlers}>
                  <Upload aria-hidden="true" />
                  <strong>{t("dropImageHere")}</strong>
                  <span>{tw("image-to-base64.dropHint")}</span>
                  <Button type="button" size="sm" className="tp-tool-drop-btn" onClick={() => fileInputRef.current?.click()}>
                    {t("chooseImage")}
                  </Button>
                  <input
                    ref={fileInputRef}
                    id="base64-file"
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
                    className="sr-only"
                    onChange={handleInput}
                  />
                </div>
              ) : (
                <Button type="button" variant="secondary" className="tp-full-button" onClick={() => fileInputRef.current?.click()}>
                  <Upload aria-hidden="true" />
                  {t("replaceImage")}
                </Button>
              )}
            </>
          ) : (
            <>
              <label htmlFor="base64-paste" className="tp-tool-label">{tw("image-to-base64.pasteLabel")}</label>
              <textarea
                id="base64-paste"
                className="tp-tool-editor"
                value={pasted}
                onChange={(event) => decodeFrom(event.target.value)}
                placeholder={tw("image-to-base64.pastePlaceholder")}
                dir="ltr"
                spellCheck={false}
                aria-invalid={errorCode === "decodeFailed"}
              />
              <p className="tp-tool-hint">{tw("image-to-base64.decodeHint")}</p>
            </>
          )}

          <div className="tp-image-stage" style={{ minHeight: 150 }}>
            {previewSrc ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img src={previewSrc} alt={tw("image-to-base64.decodePreviewAlt")} />
            ) : (
              <span className="tp-image-empty">
                {mode === "encode" ? t("noImage") : tw("image-to-base64.decodeEmptyHint")}
              </span>
            )}
          </div>

          <ImageMeta parts={metaParts} />

          {source && source.size > SIZE_WARNING_BYTES ? (
            <p className="tp-tool-hint">{tw("image-to-base64.sizeWarning")}</p>
          ) : null}
        </ToolPane>
      }
      result={
        <ToolPane
          id="base64-output-title"
          title={mode === "encode" ? tw("image-to-base64.outputTitle") : t("result")}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" variant="secondary" size="sm" onClick={async () => {
                try {
                  const text = await navigator.clipboard.readText();
                  if (mode === "encode") handleFile(new File([text], "pasted.txt", { type: "image/png" }));
                  else decodeFrom(text);
                } catch { /* Clipboard blocked; the textarea remains editable. */ }
              }}>{t("pasteText")}</Button>
              <CopyButton text={activeSnippet} label={t("copy")} copiedLabel={t("copied")} />
              <DownloadButton content={activeSnippet || null} fileName="snippet.txt" label={t("download")} />
            </div>
          }
        >
          <div className="tp-tool-group tp-tool-group--flush">
            <div className="tp-tool-segment" role="tablist" aria-label={activeLabel}>
              {([
                { value: "data" as const, label: tw("image-to-base64.dataTitle") },
                { value: "raw" as const, label: "Raw Base64" },
                { value: "css" as const, label: tw("image-to-base64.cssTitle") },
                { value: "html" as const, label: tw("image-to-base64.htmlTitle") },
              ]).map((item) => (
                <button key={item.value} type="button" role="tab" aria-selected={tab === item.value} onClick={() => setTab(item.value)}>
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="tp-output-viewer" role="region" aria-label={activeLabel} aria-live="polite">
            <code dir="ltr">{activeSnippet || tw("image-to-base64.outputEmpty")}</code>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <ToolBadge tone="neutral">{activeSnippet.length.toLocaleString()} chars</ToolBadge>
            <ToolBadge tone={previewSrc ? "success" : "neutral"}>
              {mode === "encode" ? (source?.mime ?? t("noImage")) : (decoded?.mime ?? t("noImage"))}
            </ToolBadge>
          </div>

          {mode === "decode" && decoded ? (
            <DownloadButton content={decoded.blob} fileName={decoded.name} label={t("download")} className="tp-full-button" />
          ) : null}
        </ToolPane>
      }
    />
  );
}
