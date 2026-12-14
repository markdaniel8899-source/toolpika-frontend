"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Globe } from "lucide-react";
import {
  CodeOutput,
  CopyButton,
  DownloadButton,
  ToolBadge,
  ToolEmpty,
  ToolPane,
  ToolShell,
} from "@/components/tools/workspace-ui";
import { SegmentedControl } from "@/components/tools/workspace-ui";
import {
  CORS_TARGETS,
  buildCorsConfig,
  corsSummary,
  corsWarnings,
  type CorsOptions,
  type CorsTarget,
  type WarningSeverity,
} from "./cors-header-generator.logic";

const SEVERITY_TONES: Readonly<Record<WarningSeverity, "danger" | "warning" | "neutral">> = {
  danger: "danger",
  warning: "warning",
  info: "neutral",
};

function splitList(value: string): string[] {
  return value
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
}

export default function CorsHeaderGenerator() {
  const tw = useTranslations("tools");
  const [target, setTarget] = useState<CorsTarget>("nginx");
  const [origin, setOrigin] = useState("https://app.example.com");
  const [methods, setMethods] = useState("GET, POST, OPTIONS");
  const [headers, setHeaders] = useState("Content-Type, Authorization");
  const [expose, setExpose] = useState("X-Request-Id");
  const [credentials, setCredentials] = useState(false);
  const [maxAge, setMaxAge] = useState("86400");
  const [preflight, setPreflight] = useState(true);

  const options = useMemo<CorsOptions>(
    () => ({
      origin,
      methods: splitList(methods),
      headers: splitList(headers),
      exposeHeaders: splitList(expose),
      credentials,
      maxAge: Number(maxAge) || 0,
      preflight,
      target,
    }),
    [origin, methods, headers, expose, credentials, maxAge, preflight, target],
  );

  const config = useMemo(() => buildCorsConfig(options), [options]);
  const warnings = useMemo(() => corsWarnings(options), [options]);
  const summary = useMemo(() => corsSummary(options), [options]);

  return (
    <ToolShell
      slug="cors-header-generator"
      title={tw("cors-header-generator.title")}
      icon="Globe"
      sampleLabel={tw("cors-header-generator.trySample")}
      resetLabel={tw("cors-header-generator.clear")}
      onSample={() => {
        setTarget("nginx");
        setOrigin("https://app.example.com");
        setMethods("GET, POST, OPTIONS");
        setHeaders("Content-Type, Authorization");
        setExpose("X-Request-Id");
        setCredentials(false);
        setMaxAge("86400");
        setPreflight(true);
      }}
      onReset={() => {
        setTarget("nginx");
        setOrigin("");
        setMethods("");
        setHeaders("");
        setExpose("");
        setCredentials(false);
        setMaxAge("86400");
        setPreflight(false);
      }}
      ribbonNote={tw("cors-header-generator.privacyRibbon")}
      bodyClassName="tp-tool-body--full"
      input={
        <ToolPane
          id="cors-header-generator-input-title"
          title={tw("cors-header-generator.inputLabel")}
          hint={tw("cors-header-generator.inputHint")}
        >
          <div className="tp-tool-options-grid tp-tool-options-grid--two !mt-2">
            <div className="tp-tool-group tp-tool-group--flush">
              <span className="tp-tool-group-title">{tw("cors-header-generator.targetLabel")}</span>
              <SegmentedControl<CorsTarget>
                label={tw("cors-header-generator.targetLabel")}
                value={target}
                options={CORS_TARGETS.map((entry) => ({ value: entry.value, label: entry.label }))}
                onChange={setTarget}
              />
            </div>

            <div className="tp-tool-group tp-tool-group--flush">
              <label className="tp-tool-label" htmlFor="cors-header-generator-origin">
                {tw("cors-header-generator.originLabel")}
              </label>
              <input
                id="cors-header-generator-origin"
                type="text"
                value={origin}
                onChange={(event) => setOrigin(event.target.value)}
                placeholder={tw("cors-header-generator.originPlaceholder")}
                spellCheck={false}
                dir="ltr"
                className="tp-tool-field"
              />
              <p className="tp-tool-hint !mt-1.5">{tw("cors-header-generator.originHint")}</p>
            </div>

            <div className="tp-tool-group tp-tool-group--flush">
              <label className="tp-tool-label" htmlFor="cors-header-generator-methods">
                {tw("cors-header-generator.methodsLabel")}
              </label>
              <input
                id="cors-header-generator-methods"
                type="text"
                value={methods}
                onChange={(event) => setMethods(event.target.value)}
                placeholder={tw("cors-header-generator.methodsPlaceholder")}
                spellCheck={false}
                dir="ltr"
                className="tp-tool-field"
              />
            </div>

            <div className="tp-tool-group tp-tool-group--flush">
              <label className="tp-tool-label" htmlFor="cors-header-generator-headers">
                {tw("cors-header-generator.headersLabel")}
              </label>
              <input
                id="cors-header-generator-headers"
                type="text"
                value={headers}
                onChange={(event) => setHeaders(event.target.value)}
                placeholder={tw("cors-header-generator.headersPlaceholder")}
                spellCheck={false}
                dir="ltr"
                className="tp-tool-field"
              />
            </div>

            <div className="tp-tool-group tp-tool-group--flush">
              <label className="tp-tool-label" htmlFor="cors-header-generator-expose">
                {tw("cors-header-generator.exposeLabel")}
              </label>
              <input
                id="cors-header-generator-expose"
                type="text"
                value={expose}
                onChange={(event) => setExpose(event.target.value)}
                placeholder={tw("cors-header-generator.exposePlaceholder")}
                spellCheck={false}
                dir="ltr"
                className="tp-tool-field"
              />
            </div>

            <div className="tp-tool-group tp-tool-group--flush">
              <label className="tp-tool-label" htmlFor="cors-header-generator-max-age">
                {tw("cors-header-generator.maxAgeLabel")}
              </label>
              <input
                id="cors-header-generator-max-age"
                type="number"
                min={0}
                max={86400}
                value={maxAge}
                onChange={(event) => setMaxAge(event.target.value)}
                className="tp-tool-field"
              />
            </div>

            <div className="tp-tool-group tp-tool-group--flush">
              <label className="tp-tool-check" htmlFor="cors-header-generator-credentials">
                <input
                  id="cors-header-generator-credentials"
                  type="checkbox"
                  checked={credentials}
                  onChange={(event) => setCredentials(event.target.checked)}
                />
                <span>{tw("cors-header-generator.credentialsLabel")}</span>
              </label>
              <p className="tp-tool-hint !mt-1">{tw("cors-header-generator.credentialsHint")}</p>
            </div>

            <div className="tp-tool-group tp-tool-group--flush">
              <label className="tp-tool-check" htmlFor="cors-header-generator-preflight">
                <input
                  id="cors-header-generator-preflight"
                  type="checkbox"
                  checked={preflight}
                  onChange={(event) => setPreflight(event.target.checked)}
                />
                <span>{tw("cors-header-generator.preflightLabel")}</span>
              </label>
              <p className="tp-tool-hint !mt-1">{tw("cors-header-generator.preflightHint")}</p>
            </div>
          </div>
        </ToolPane>
      }
      result={
        <ToolPane
          id="cors-header-generator-result-title"
          title={tw("cors-header-generator.outputLabel")}
          result
          actions={
            <>
              <CopyButton
                text={config}
                label={tw("cors-header-generator.copyLabel")}
                copiedLabel={tw("cors-header-generator.copiedLabel")}
              />
              <DownloadButton
                content={config || null}
                fileName="cors-config.txt"
                label={tw("cors-header-generator.downloadLabel")}
                variant="primary"
              />
            </>
          }
          footer={
            config ? (
              <div className="flex flex-wrap items-center gap-2">
                <ToolBadge tone="accent">{summary}</ToolBadge>
                {warnings.length > 0 ? (
                  <ToolBadge tone="warning">
                    {warnings.length} {tw("cors-header-generator.warningLabel")}
                  </ToolBadge>
                ) : (
                  <ToolBadge tone="success">{tw("cors-header-generator.noWarningsLabel")}</ToolBadge>
                )}
              </div>
            ) : null
          }
        >
          {config ? (
            <>
              {warnings.length > 0 ? (
                <ul className="mb-3 flex flex-col gap-1.5" aria-label={tw("cors-header-generator.warningLabel")}>
                  {warnings.map((warning) => (
                    <li
                      key={warning.id}
                      className="rounded-[10px] border border-[var(--border)] bg-[var(--bg)] p-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[13px] font-medium text-[var(--text)]">
                          {tw(`cors-header-generator.warning.${warning.id}`)}
                        </span>
                        <ToolBadge tone={SEVERITY_TONES[warning.severity]}>{warning.severity}</ToolBadge>
                      </div>
                      <p className="tp-tool-hint !mt-1.5">{warning.message}</p>
                    </li>
                  ))}
                </ul>
              ) : null}

              <CodeOutput
                code={config}
                language="text"
                label={tw("cors-header-generator.outputLabel")}
                fileName="cors-config.txt"
                mimeType="text/plain;charset=utf-8"
                downloadTone="primary"
                bodyClassName="scrollbar-thin"
              />
            </>
          ) : (
            <ToolEmpty
              icon={<Globe className="h-5 w-5" aria-hidden="true" />}
              title={tw("cors-header-generator.emptyTitle")}
              hint={tw("cors-header-generator.emptyHint")}
            />
          )}
        </ToolPane>
      }
    />
  );
}
