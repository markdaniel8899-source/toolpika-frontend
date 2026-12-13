"use client";

import { useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Code } from "lucide-react";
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
import { SAMPLE_API_JSON, inferFromJson, type SchemaInference } from "./api-schema-inspector.logic";

type Tab = "schema" | "typescript" | "summary";

function summaryText(value: SchemaInference): string {
  const lines = [
    `Inferred from ${value.valueCount} sample values`,
    `Root type: ${value.rootType}`,
    "",
  ];
  for (const field of value.summary) {
    const flags: string[] = [];
    if (field.optional) flags.push("optional");
    if (field.nullable) flags.push("nullable");
    const suffix = flags.length ? ` (${flags.join(", ")})` : "";
    const examples = field.samples ? ` e.g. ${field.samples}` : "";
    lines.push(`${field.path}: ${field.type}${suffix}${examples}`);
  }
  return lines.join("\n");
}

export default function ApiSchemaInspector() {
  const tw = useTranslations("tools");
  const tUi = useTranslations("toolUi");
  const ui = useToolUi("api-schema-inspector");
  const label = (key: string, fallback: string) => ui.read(key, fallback);
  const title = tw.has("api-schema-inspector.title")
    ? tw("api-schema-inspector.title")
    : "API Schema Inspector";
  const ribbon = tUi.has("processedLocally")
    ? tUi("processedLocally")
    : "Processed 100% locally in your browser.";

  const [source, setSource] = useState("");
  const [tab, setTab] = useState<Tab>("schema");
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  const inferred = useMemo(() => {
    if (!source.trim()) return null;
    try {
      return { ok: true as const, value: inferFromJson(source) };
    } catch (error) {
      return {
        ok: false as const,
        message: error instanceof Error ? error.message : "This is not valid JSON.",
      };
    }
  }, [source]);

  const value = inferred && inferred.ok ? inferred.value : null;
  const code = value
    ? tab === "schema"
      ? `${JSON.stringify(value.schema, null, 2)}\n`
      : tab === "typescript"
        ? value.typescript
        : summaryText(value)
    : "";

  const handleSample = () => {
    setSource(SAMPLE_API_JSON);
    inputRef.current?.focus();
  };
  const handleClear = () => {
    setSource("");
    inputRef.current?.focus();
  };

  const tabs: { value: Tab; label: string }[] = [
    { value: "schema", label: label("schemaTabLabel", "JSON Schema") },
    { value: "typescript", label: label("typescriptTabLabel", "TypeScript") },
    { value: "summary", label: label("summaryTabLabel", "Summary") },
  ];

  const outputLabel = tab === "schema"
    ? label("schemaTabLabel", "JSON Schema")
    : tab === "typescript"
      ? label("typescriptTabLabel", "TypeScript")
      : label("summaryTabLabel", "Summary");

  return (
    <ToolShell
      slug="api-schema-inspector"
      title={title}
      icon="Code"
      sampleLabel={label("sampleLabel", "Try sample")}
      resetLabel={label("clearLabel", "Clear")}
      onSample={handleSample}
      onReset={handleClear}
      ribbonNote={ribbon}
      bodyClassName="tp-image-body--6-6"
      input={
        <ToolPane
          id="api-schema-input-title"
          title={label("inputLabel", "JSON payload")}
          hint={label("emptyHint", "Paste one JSON example. Types, nullable fields and required keys are inferred locally.")}
        >
          <textarea
            ref={inputRef}
            value={source}
            onChange={(event) => setSource(event.target.value)}
            aria-label={label("inputLabel", "JSON payload")}
            placeholder={'{ "id": 1, "name": "Ada" }'}
            spellCheck={false}
            dir="ltr"
            className="tp-tool-editor scrollbar-thin"
            style={{ minHeight: 360 }}
          />
          {inferred && !inferred.ok ? (
            <p className="tp-tool-error" role="alert" style={{ marginTop: 10 }}>
              {inferred.message}
            </p>
          ) : null}
        </ToolPane>
      }
      result={
        <ToolPane
          id="api-schema-result-title"
          title={label("outputLabel", "Inferred schema")}
          result
        >
          {!inferred || !value ? (
            <ToolEmpty
              icon={<Code aria-hidden="true" />}
              title={label("resultLabel", "Inferred result")}
              hint={
                inferred && !inferred.ok
                  ? inferred.message
                  : label("emptyHint", "Paste JSON or try the sample to generate a schema.")
              }
            />
          ) : (
            <>
              <div style={{ marginBottom: 14 }}>
                <SegmentedControl
                  label={label("resultLabel", "Inferred result")}
                  value={tab}
                  options={tabs}
                  onChange={setTab}
                />
              </div>
              <HeroValue
                label={label("resultLabel", "Inferred result")}
                value={String(value.summary.length)}
                note={`${value.rootType} · ${value.valueCount} sample values`}
              />
              <div className="tp-studio-table scrollbar-thin" style={{ maxHeight: 220 }}>
                {value.summary.slice(0, 20).map((field) => (
                  <div className="tp-studio-meta-row" key={field.path}>
                    <span>{field.path}</span>
                    <b>{field.type}{field.optional ? " · optional" : ""}{field.nullable ? " · nullable" : ""}</b>
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-2" style={{ marginBottom: 12, marginTop: 12 }}>
                <ToolBadge tone="neutral">Draft-07</ToolBadge>
                <ToolBadge tone="neutral">{value.summary.length} fields</ToolBadge>
                <ToolBadge tone="neutral">{value.rootType}</ToolBadge>
              </div>
              <CodeOutput
                code={code}
                language={tab === "schema" ? "json" : tab === "typescript" ? "js" : "text"}
                label={outputLabel}
                fileName={
                  tab === "schema"
                    ? "schema.json"
                    : tab === "typescript"
                      ? "types.ts"
                      : "schema-summary.txt"
                }
                mimeType={
                  tab === "schema"
                    ? "application/json;charset=utf-8"
                    : "text/plain;charset=utf-8"
                }
                downloadTone="primary"
                bodyClassName="scrollbar-thin"
                wrap
              />
            </>
          )}
        </ToolPane>
      }
    />
  );
}
