"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { FileImage } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DownloadButton, ToolBadge, ToolEmpty, ToolPane, ToolShell } from "@/components/tools/workspace-ui";
import {
  base64ToBytes,
  detectImageMime,
  extensionForMime,
  formatBytes,
  parseBase64Payload,
  reencodeImage,
} from "./base64-to-image.logic";

interface DecodedPayload {
  mime: string;
  bytes: Uint8Array<ArrayBuffer>;
  byteLength: number;
  url: string;
}

const SAMPLE_DATA_URL =
  "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI2NDAiIGhlaWdodD0iNDAiIHZpZXdCb3g9IjAgMCA2NDAgNDAiPjxyZWN0IHdpZHRoPSI2NDAiIGhlaWdodD0iNDAiIGZpbGwjIiMxYjJmOGYiLz48Y2lyY2xlIGN4PSIyMjAiIGN5PSIyMCIgcj0iMTYwIiBmaWxsPSIjZmY4ZjAwIi8+PC9zdmc+";

export default function Base64ToImage() {
  const tw = useTranslations("tools");
  const tUi = useTranslations("toolUi");
  const [source, setSource] = useState("");
  const [decoded, setDecoded] = useState<DecodedPayload | null>(null);
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const [exports, setExports] = useState<{ png: Blob | null; webp: Blob | null }>({
    png: null,
    webp: null,
  });
  const [error, setError] = useState("");
  const urlRef = useRef<string | null>(null);

  useEffect(() => {
    return () => {
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    };
  }, []);

  const decode = (value: string) => {
    setSource(value);
    if (!value.trim()) {
      setDecoded(null);
      setSize(null);
      setError("");
      if (urlRef.current) {
        URL.revokeObjectURL(urlRef.current);
        urlRef.current = null;
      }
      return;
    }

    const parsed = parseBase64Payload(value);
    if (parsed.error === "empty") {
      setDecoded(null);
      setError("");
      return;
    }
    if (parsed.error) {
      setDecoded(null);
      setError(
        parsed.error === "notBase64"
          ? tw("base64-to-image.errorNotBase64")
          : tw("base64-to-image.errorInvalid"),
      );
      return;
    }

    try {
      const bytes = base64ToBytes(parsed.base64);
      if (bytes.length === 0) {
        setDecoded(null);
        setError(tw("base64-to-image.errorInvalid"));
        return;
      }
      const detected = detectImageMime(bytes);
      if (!detected) {
        setDecoded(null);
        setError(tw("base64-to-image.errorNotImage"));
        return;
      }
      const mime = detected === "image/svg+xml" ? detected : detected;
      const blob = new Blob([bytes], { type: mime });
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
      const url = URL.createObjectURL(blob);
      urlRef.current = url;
      setDecoded({ mime, bytes, byteLength: bytes.length, url });
      setSize(null);
      setError("");
    } catch {
      setDecoded(null);
      setError(tw("base64-to-image.errorInvalid"));
    }
  };

  useEffect(() => {
    if (!decoded) return;
    let cancelled = false;
    const image = new Image();
    image.onload = () => {
      if (!cancelled) setSize({ width: image.naturalWidth, height: image.naturalHeight });
    };
    image.onerror = () => {
      if (!cancelled) setSize(null);
    };
    image.src = decoded.url;
    return () => {
      cancelled = true;
    };
  }, [decoded]);

  const exportBlob = useMemo(() => {
    if (!decoded) return null;
    return new Blob([decoded.bytes], { type: decoded.mime });
  }, [decoded]);

  // Re-encode the decoded picture so it can be saved as PNG or WebP too.
  useEffect(() => {
    if (!decoded) {
      setExports({ png: null, webp: null });
      return;
    }
    let cancelled = false;
    void (async () => {
      const [png, webp] = await Promise.all([
        reencodeImage(decoded.url, "image/png"),
        reencodeImage(decoded.url, "image/webp", 0.92),
      ]);
      if (!cancelled) setExports({ png, webp });
    })();
    return () => {
      cancelled = true;
    };
  }, [decoded]);

  const fileName = decoded ? `decoded-image.${extensionForMime(decoded.mime)}` : "decoded-image.png";

  return (
    <ToolShell
      slug="base64-to-image"
      title={tw("base64-to-image.title")}
      icon="FileImage"
      sampleLabel={tw("base64-to-image.trySample")}
      resetLabel={tUi("clear")}
      onSample={() => decode(SAMPLE_DATA_URL)}
      onReset={() => decode("")}
      ribbonNote={tw("base64-to-image.privacyRibbon")}
      notice={error || undefined}
      noticeTone="danger"
      bodyClassName="tp-image-body--6-6"
      input={
        <ToolPane
          id="base64-to-image-input-title"
          title={tw("base64-to-image.inputLabel")}
          hint={tw("base64-to-image.inputHint")}
          actions={
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={async () => {
                try {
                  const text = await navigator.clipboard.readText();
                  if (text) decode(text);
                } catch {
                  // Clipboard access can be blocked; the textarea stays editable.
                }
              }}
            >
              {tUi("pasteText")}
            </Button>
          }
        >
          <textarea
            value={source}
            onChange={(event) => decode(event.target.value)}
            placeholder={tw("base64-to-image.inputPlaceholder")}
            aria-label={tw("base64-to-image.inputLabel")}
            spellCheck={false}
            dir="ltr"
            className="tp-tool-editor scrollbar-thin"
            style={{ minHeight: 220 }}
          />
        </ToolPane>
      }
      result={
        <ToolPane
          id="base64-to-image-result-title"
          title={tw("base64-to-image.outputLabel")}
          hint={tw("base64-to-image.outputHint")}
          result
          actions={
            decoded ? (
              <div className="flex flex-wrap items-center gap-2">
                <DownloadButton
                  content={exportBlob}
                  fileName={fileName}
                  mimeType={decoded.mime}
                  label={tw("base64-to-image.exportOriginal")}
                  variant="default"
                />
                <DownloadButton
                  content={exports.png}
                  fileName="decoded-image.png"
                  mimeType="image/png"
                  label={tw("base64-to-image.exportPng")}
                />
                <DownloadButton
                  content={exports.webp}
                  fileName="decoded-image.webp"
                  mimeType="image/webp"
                  label={tw("base64-to-image.exportWebp")}
                />
              </div>
            ) : null
          }
        >
          {decoded ? (
            <>
              <div
                className="tp-image-stage h-[320px] sm:h-[360px] w-full flex items-center justify-center overflow-hidden"
                style={{
                  backgroundImage:
                    "linear-gradient(45deg, var(--border) 25%, transparent 25%), linear-gradient(-45deg, var(--border) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, var(--border) 75%), linear-gradient(-45deg, transparent 75%, var(--border) 75%)",
                  backgroundSize: "16px 16px",
                  backgroundPosition: "0 0, 0 8px, 8px -8px, -8px 0",
                  borderRadius: 10,
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={decoded.url}
                  alt={tw("base64-to-image.previewAlt")}
                  className="max-w-full max-h-full object-contain"
                />
              </div>
              <div className="flex flex-wrap items-center gap-2" style={{ marginTop: 12 }}>
                <ToolBadge tone="success">{decoded.mime}</ToolBadge>
                <ToolBadge tone="neutral">{formatBytes(decoded.byteLength)}</ToolBadge>
                {size ? (
                  <ToolBadge tone="neutral">
                    {size.width} x {size.height} px
                  </ToolBadge>
                ) : null}
              </div>
            </>
          ) : (
            <ToolEmpty
              icon={<FileImage aria-hidden="true" />}
              title={tw("base64-to-image.emptyTitle")}
              hint={tw("base64-to-image.emptyHint")}
            />
          )}
        </ToolPane>
      }
    />
  );
}
