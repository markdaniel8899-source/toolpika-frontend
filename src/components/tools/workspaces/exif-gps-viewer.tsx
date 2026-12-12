"use client";

import { useEffect, useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { Globe, MapPin, Upload } from "lucide-react";
import { ToolBadge, ToolEmpty, ToolPane, ToolShell, DownloadButton } from "../workspace-ui";
import { useToolUi } from "./pdf-i18n";
import { ImageMeta } from "../image-workspace-ui";
import { formatBytes } from "./image-studio-utils";
import { createSampleGpsJpeg, inspectGps, type GpsReport } from "./exif-gps-viewer.logic";

/**
 * Local coordinate plot. No tile server is contacted, so the preview keeps the
 * same promise as the rest of the tool: the file never leaves the device.
 */
function CoordinatePlot({ latitude, longitude }: { latitude: number; longitude: number }) {
  const x = ((longitude + 180) / 360) * 100;
  const y = ((90 - latitude) / 180) * 100;
  return (
    <svg
      viewBox="0 0 100 100"
      role="img"
      aria-label={`Coordinate plot at latitude ${latitude.toFixed(4)}, longitude ${longitude.toFixed(4)}`}
      className="h-full w-full rounded-[10px] border border-[var(--border)] bg-[var(--bg)]"
    >
      <g stroke="var(--border)" strokeWidth="0.4">
        {[10, 30, 50, 70, 90].map((value) => (
          <line key={`v${value}`} x1={value} y1="0" x2={value} y2="100" />
        ))}
        {[10, 30, 50, 70, 90].map((value) => (
          <line key={`h${value}`} x1="0" y1={value} x2="100" y2={value} />
        ))}
        <line x1="50" y1="0" x2="50" y2="100" strokeWidth="0.7" />
        <line x1="0" y1="50" x2="100" y2="50" strokeWidth="0.7" />
      </g>
      <circle cx={x} cy={y} r="4" fill="var(--accent)" opacity="0.18" />
      <circle cx={x} cy={y} r="1.8" fill="var(--accent)" />
    </svg>
  );
}

export default function ExifGpsViewer() {
  const ui = useToolUi("exif-gps-viewer");
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [report, setReport] = useState<GpsReport | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1600);
    return () => clearTimeout(timer);
  }, [copied]);

  const handleFile = async (candidate: File | undefined) => {
    if (!candidate) return;
    setBusy(true);
    setError("");
    setReport(null);
    setCopied(false);
    try {
      const bytes = new Uint8Array(await candidate.arrayBuffer());
      const result = inspectGps(bytes);
      if (!result.gps) {
        setError(ui.read("errorHint", "No GPS block was found. Use a camera photo that stored a location."));
        setFile(candidate);
        setReport(result);
        return;
      }
      setFile(candidate);
      setReport(result);
    } catch {
      setError(ui.read("errorHint", "That file could not be read."));
    } finally {
      setBusy(false);
    }
  };

  const reset = () => {
    setFile(null);
    setReport(null);
    setBusy(false);
    setError("");
    setCopied(false);
  };

  const onInput = (event: ChangeEvent<HTMLInputElement>) => {
    void handleFile(event.target.files?.[0]);
    event.target.value = "";
  };

  const drop = {
    onDragOver: (event: DragEvent<HTMLDivElement>) => { event.preventDefault(); setDragging(true); },
    onDragLeave: () => setDragging(false),
    onDrop: (event: DragEvent<HTMLDivElement>) => {
      event.preventDefault();
      setDragging(false);
      void handleFile(event.dataTransfer.files?.[0]);
    },
  };

  const gps = report?.gps ?? null;
  const coordinates = gps?.latitude !== null && gps?.longitude !== null && gps
    ? `${gps.latitude.toFixed(6)}, ${gps.longitude.toFixed(6)}`
    : "";

  const text = report
    ? JSON.stringify({
      file: file?.name ?? "",
      container: report.container,
      exifBytes: report.tiffBytes,
      latitude: gps?.latitude ?? null,
      longitude: gps?.longitude ?? null,
      altitude: gps?.altitude ?? null,
      date: gps?.date ?? "-",
      time: gps?.time ?? "-",
      tags: report.rows,
      note: report.note,
    }, null, 2)
    : "";

  const copy = async () => {
    if (!coordinates) return;
    try {
      await navigator.clipboard.writeText(coordinates);
      setCopied(true);
    } catch {
      // The coordinates stay visible on screen.
    }
  };

  const stem = (file?.name ?? "photo").replace(/\.[^.]+$/u, "") || "photo";
  const mapLinks = coordinates
    ? [
      {
        label: "OpenStreetMap",
        href: `https://www.openstreetmap.org/?mlat=${gps?.latitude}&mlon=${gps?.longitude}#map=15/${gps?.latitude}/${gps?.longitude}`,
      },
      {
        label: "Google Maps",
        href: `https://www.google.com/maps/search/?api=1&query=${gps?.latitude},${gps?.longitude}`,
      },
      {
        label: "Apple Maps",
        href: `https://maps.apple.com/?ll=${gps?.latitude},${gps?.longitude}`,
      },
    ]
    : [];

  return (
    <ToolShell
      slug="exif-gps-viewer"
      title={ui.read("title", "EXIF GPS Map Viewer")}
      icon="Globe"
      sampleLabel={ui.read("sampleLabel", "Try sample")}
      resetLabel={ui.read("clearLabel", "Clear")}
      onSample={() => void createSampleGpsJpeg().then((sample) => handleFile(sample)).catch(() => setError(ui.read("errorHint", "The sample could not be generated in this browser.")))}
      onReset={reset}
      bodyClassName="tp-image-body--6-6"
      ribbonNote={ui.read("ribbonNote", "Processed 100% locally in your browser.")}
      input={
        <ToolPane id="gps-input" title={ui.read("inputLabel", "Photo file")}>
          <input ref={fileRef} type="file" accept="image/jpeg,image/tiff,image/png,image/webp,.jpg,.jpeg,.tif,.tiff,.png,.webp" className="sr-only" onChange={onInput} />
          <div className="tp-image-stage h-[320px] w-full flex items-center justify-center overflow-hidden" {...drop}>
            <button
              type="button"
              className="tp-image-stage-drop tp-image-stage-drop--actions"
              data-dragging={dragging ? "true" : undefined}
              onClick={() => fileRef.current?.click()}
            >
              <Upload aria-hidden="true" />
              <strong>{file ? file.name : ui.read("inputLabel", "Photo file")}</strong>
              <small>{ui.read("emptyHint", "Drop a photo here or choose one to read its GPS metadata.")}</small>
              <span className="tp-image-stage-badge">JPEG - TIFF - PNG - WebP</span>
            </button>
          </div>
          <ImageMeta parts={file ? [
            { name: file.name },
            formatBytes(file.size),
            report?.container ?? "",
            report?.tiffBytes ? `${report.tiffBytes} B EXIF` : "",
          ] : []} />
          {error ? <p className="tp-tool-error" role="alert">{error}</p> : null}
        </ToolPane>
      }
      result={
        <ToolPane
          id="gps-output"
          title={ui.read("outputLabel", "GPS location")}
          actions={
            <ToolBadge tone={busy ? "accent" : coordinates ? "success" : "neutral"}>
              {busy ? ui.read("busyLabel", "Reading") : coordinates ? ui.read("statusReady", "Location found") : ui.read("resultLabel", "No location")}
            </ToolBadge>
          }
        >
          <div className="flex flex-col gap-3">
            {!report ? (
              <ToolEmpty
                icon={<Globe aria-hidden="true" />}
                title={ui.read("resultLabel", "No location yet")}
                hint={ui.read("emptyHint", "Load a photo to read its GPS coordinates.")}
              />
            ) : (
              <>
                <p className="tp-tool-hint">{report.note}</p>
                {coordinates ? (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-[132px_minmax(0,1fr)] sm:items-center">
                    <div className="h-[132px] w-full">
                      <CoordinatePlot latitude={gps?.latitude ?? 0} longitude={gps?.longitude ?? 0} />
                    </div>
                    <div className="flex flex-col gap-2">
                      <p className="tp-tool-hint">
                        {ui.read("coordinatesLabel", "Coordinates")}: <b className="text-[var(--text)]">{coordinates}</b>
                      </p>
                      {gps?.latitudeDms ? (
                        <p className="tp-tool-hint">
                          {ui.read("dmsLabel", "Degrees")}: {gps.latitudeDms} / {gps.longitudeDms}
                        </p>
                      ) : null}
                    </div>
                  </div>
                ) : null}
                {report.rows.length ? (
                  <div className="tp-studio-table">
                    {report.rows.map((row) => (
                      <div className="tp-studio-meta-row" key={row.label}>
                        <span>{row.label}</span>
                        <b>{row.value}</b>
                      </div>
                    ))}
                  </div>
                ) : null}
                {mapLinks.length ? (
                  <div className="flex flex-wrap gap-2">
                    {mapLinks.map((link) => (
                      <a
                        key={link.label}
                        className="tp-tool-drop-btn"
                        href={link.href}
                        target="_blank"
                        rel="noreferrer noopener"
                      >
                        <MapPin aria-hidden="true" />
                        {link.label}
                      </a>
                    ))}
                  </div>
                ) : null}
              </>
            )}
            <div className="flex flex-wrap gap-2">
              <button type="button" className="tp-tool-drop-btn" disabled={!coordinates} onClick={() => void copy()}>
                {copied ? ui.read("copiedLabel", "Copied") : ui.read("copyCoordinatesLabel", "Copy coordinates")}
              </button>
              <DownloadButton
                content={text}
                fileName={`${stem}-gps-report.json`}
                mimeType="application/json"
                label={ui.read("downloadLabel", "Download report")}
                disabled={!text}
              />
            </div>
          </div>
        </ToolPane>
      }
    />
  );
}
