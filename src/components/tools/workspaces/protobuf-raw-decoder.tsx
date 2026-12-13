"use client";

import { useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Braces } from "lucide-react";
import {
  CodeOutput,
  HeroValue,
  SegmentedControl,
  ToolBadge,
  ToolEmpty,
  ToolPane,
  ToolShell,
} from "@/components/tools/workspace-ui";
import { useToolUi } from "./pdf-i18n";
import {
  SAMPLE_PROTO_BASE64,
  SAMPLE_PROTO_HEX,
  decodeBase64,
  decodeHex,
  decodeProtobuf,
  fieldToJson,
  wireTypeName,
  type ProtoField,
} from "./protobuf-raw-decoder.logic";

type InputMode = "hex" | "base64";

const KIND_LABELS: Record<ProtoField["kind"], string> = {
  varint: "varint",
  fixed64: "64-bit",
  string: "string",
  message: "nested message",
  bytes: "bytes",
  fixed32: "32-bit",
};

function preview(field: ProtoField): string {
  if (Array.isArray(field.value)) return `${field.value.length} fields`;
  const text = field.value === null ? "none" : String(field.value);
  return text.length > 42 ? `${text.slice(0, 42)}...` : text;
}

function FieldTree({ fields }: { fields: ProtoField[] }) {
  if (fields.length === 0) return null;
  return (
    <ul style={{ listStyle: "none", margin: 0, paddingLeft: 12 }}>
      {fields.map((field, index) => (
        <li key={`${field.field}-${field.offset}-${index}`} style={{ marginBottom: 6 }}>
          <details>
            <summary style={{ cursor: "pointer", fontSize: 12, lineHeight: 1.5 }}>
              <span className="tp-tool-label">#{field.field}</span>{" "}
              <span>{KIND_LABELS[field.kind]}</span>{" "}
              <code dir="ltr" style={{ color: "var(--muted)" }}>{preview(field)}</code>
            </summary>
            <div style={{ padding: "6px 0 2px 4px", fontSize: 11, color: "var(--muted)" }}>
              <span>{wireTypeName(field.wireType)}</span>
              <span> · offset {field.offset}</span>
              <span> · {field.length} bytes</span>
              {field.detail ? (
                <p style={{ margin: "4px 0 0", wordBreak: "break-all" }}>{field.detail}</p>
              ) : null}
              <p style={{ margin: "4px 0 0", fontFamily: "monospace", wordBreak: "break-all" }}>
                {field.rawHex}
              </p>
            </div>
            {field.kind === "message" && Array.isArray(field.value) ? (
              <FieldTree fields={field.value} />
            ) : null}
          </details>
        </li>
      ))}
    </ul>
  );
}

export default function ProtobufRawDecoder() {
  const tw = useTranslations("tools");
  const tUi = useTranslations("toolUi");
  const ui = useToolUi("protobuf-raw-decoder");
  const label = (key: string, fallback: string) => ui.read(key, fallback);
  const title = tw.has("protobuf-raw-decoder.title")
    ? tw("protobuf-raw-decoder.title")
    : "Protobuf Raw Decoder";
  const ribbon = tUi.has("processedLocally")
    ? tUi("processedLocally")
    : "Processed 100% locally in your browser.";

  const [mode, setMode] = useState<InputMode>("hex");
  const [raw, setRaw] = useState("");
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  const decoded = useMemo(() => {
    if (!raw.trim()) return null;
    try {
      const bytes = mode === "hex" ? decodeHex(raw) : decodeBase64(raw);
      return { ok: true as const, value: decodeProtobuf(bytes) };
    } catch (error) {
      return {
        ok: false as const,
        message: error instanceof Error ? error.message : "Unable to decode these bytes.",
      };
    }
  }, [raw, mode]);

  const fields = decoded && decoded.ok ? decoded.value.fields : [];
  const json = decoded && decoded.ok ? JSON.stringify(fields.map(fieldToJson), null, 2) : "";

  const handleSample = () => {
    // Load the sample that matches the encoding the reader is already using.
    setRaw(mode === "hex" ? SAMPLE_PROTO_HEX : SAMPLE_PROTO_BASE64);
    inputRef.current?.focus();
  };
  const handleClear = () => {
    setRaw("");
    inputRef.current?.focus();
  };

  const modeOptions = [
    { value: "hex" as const, label: label("hexLabel", "Hex") },
    { value: "base64" as const, label: label("base64Label", "Base64") },
  ];

  return (
    <ToolShell
      slug="protobuf-raw-decoder"
      title={title}
      icon="Braces"
      sampleLabel={label("sampleLabel", "Try sample")}
      resetLabel={label("clearLabel", "Clear")}
      onSample={handleSample}
      onReset={handleClear}
      ribbonNote={ribbon}
      bodyClassName="tp-image-body--6-6"
      input={
        <ToolPane
          id="protobuf-input-title"
          title={label("inputLabel", "Protobuf bytes")}
          hint={label("emptyHint", "Paste hex or Base64 protobuf bytes. No schema file is needed.")}
        >
          <SegmentedControl
            label={label("inputLabel", "Protobuf bytes")}
            value={mode}
            options={modeOptions}
            onChange={setMode}
          />
          <textarea
            ref={inputRef}
            value={raw}
            onChange={(event) => setRaw(event.target.value)}
            aria-label={label("inputLabel", "Protobuf bytes")}
            placeholder={mode === "hex" ? "08 96 01 12 05 68 65 6c 6c 6f" : "CJIB..."}
            spellCheck={false}
            dir="ltr"
            className="tp-tool-editor scrollbar-thin"
            style={{ marginTop: 12, minHeight: 180 }}
          />
          {decoded && !decoded.ok ? (
            <p className="tp-tool-error" role="alert" style={{ marginTop: 10 }}>
              {decoded.message}
            </p>
          ) : null}
        </ToolPane>
      }
      result={
        <ToolPane
          id="protobuf-result-title"
          title={label("outputLabel", "Decoded fields")}
          result
        >
          {!decoded ? (
            <ToolEmpty
              icon={<Braces aria-hidden="true" />}
              title={label("resultLabel", "Decoded fields")}
              hint={label("emptyHint", "Paste wire bytes or try the sample to see the field tree.")}
            />
          ) : !decoded.ok ? (
            <ToolEmpty
              icon={<Braces aria-hidden="true" />}
              title={label("errorHint", "Nothing to show")}
              hint={decoded.message}
            />
          ) : (
            <>
              <HeroValue
                label={label("resultLabel", "Decoded fields")}
                value={String(fields.length)}
                note={`${decoded.value.byteLength} bytes read locally`}
              />
              <div className="flex flex-wrap items-center gap-2" style={{ marginBottom: 12, marginTop: 12 }}>
                <ToolBadge tone="neutral">{fields.length} fields</ToolBadge>
                <ToolBadge tone="neutral">{decoded.value.byteLength} bytes</ToolBadge>
              </div>
              <div
                className="scrollbar-thin"
                style={{ maxHeight: 280, overflow: "auto", paddingRight: 4 }}
              >
                <FieldTree fields={fields} />
              </div>
              <div style={{ marginTop: 16 }}>
                <CodeOutput
                  code={json}
                  language="json"
                  label={label("jsonLabel", "Decoded fields as JSON")}
                  fileName="decoded-protobuf.json"
                  mimeType="application/json;charset=utf-8"
                  downloadTone="primary"
                  bodyClassName="scrollbar-thin"
                  wrap
                />
              </div>
            </>
          )}
        </ToolPane>
      }
    />
  );
}
