"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Lock } from "lucide-react";
import {
  CodeOutput,
  CopyButton,
  DownloadButton,
  FileUploadButton,
  ToolBadge,
  ToolEmpty,
  ToolPane,
  ToolShell,
} from "@/components/tools/workspace-ui";
import { SegmentedControl } from "@/components/tools/workspace-ui";
import {
  SRI_ALGORITHMS,
  SRI_SAMPLE,
  buildTag,
  describeAlgorithm,
  extractResources,
  formatIntegrity,
  hashBytes,
  type ResourceReference,
  type SriAlgorithm,
} from "./sri-hash-generator.logic";

type TagKind = "script" | "link";

const SAMPLE_FILE_CONTENTS = `export function greet(name) {
  return "Hello " + name;
}
`;

export default function SriHashGenerator() {
  const tw = useTranslations("tools");
  const htmlRef = useRef<HTMLTextAreaElement | null>(null);

  const [html, setHtml] = useState("");
  const [url, setUrl] = useState("");
  const [tag, setTag] = useState<TagKind>("script");
  const [algorithm, setAlgorithm] = useState<SriAlgorithm>("sha256");
  const [fileBytes, setFileBytes] = useState<Uint8Array | null>(null);
  const [fileName, setFileName] = useState("");
  const [pastedFile, setPastedFile] = useState("");
  const [hashes, setHashes] = useState<Record<SriAlgorithm, string> | null>(null);

  const resources = useMemo(() => extractResources(html), [html]);

  useEffect(() => {
    let cancelled = false;
    if (!fileBytes) {
      setHashes(null);
      return;
    }
    const run = async () => {
      const entries = await Promise.all(
        SRI_ALGORITHMS.map(async (name) => [name, await hashBytes(fileBytes, name)] as const),
      );
      if (!cancelled) setHashes(Object.fromEntries(entries) as Record<SriAlgorithm, string>);
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [fileBytes]);

  const integrity = hashes ? formatIntegrity(algorithm, hashes[algorithm]) : "";
  const output = url.trim() && integrity
    ? buildTag({ url: url.trim(), tag, crossOrigin: false }, integrity)
    : "";

  const selectResource = (resource: ResourceReference) => {
    setUrl(resource.url);
    setTag(resource.tag);
  };

  const handleFile = async (file: File | undefined) => {
    if (!file) {
      setFileBytes(null);
      setFileName("");
      return;
    }
    const buffer = new Uint8Array(await file.arrayBuffer());
    setFileBytes(buffer);
    setFileName(file.name);
  };

  const handlePastedFile = (value: string) => {
    setPastedFile(value);
    if (!value.trim()) {
      setFileBytes(null);
      setFileName("");
      return;
    }
    setFileBytes(new TextEncoder().encode(value));
    setFileName(tw("sri-hash-generator.pastedFileLabel"));
  };

  return (
    <ToolShell optionsAbove
      slug="sri-hash-generator"
      title={tw("sri-hash-generator.title")}
      icon="Lock"
      sampleLabel={tw("sri-hash-generator.trySample")}
      resetLabel={tw("sri-hash-generator.clear")}
      onSample={() => {
        setHtml(SRI_SAMPLE);
        setUrl("https://cdn.example.com/app.js");
        setTag("script");
        setPastedFile(SAMPLE_FILE_CONTENTS);
        setFileBytes(new TextEncoder().encode(SAMPLE_FILE_CONTENTS));
        setFileName(tw("sri-hash-generator.pastedFileLabel"));
        htmlRef.current?.focus();
      }}
      onReset={() => {
        setHtml("");
        setUrl("");
        setPastedFile("");
        setFileBytes(null);
        setFileName("");
        htmlRef.current?.focus();
      }}
      ribbonNote={tw("sri-hash-generator.privacyRibbon")}
      bodyClassName="tp-tool-body--full"
      input={
        <ToolPane
          id="sri-hash-generator-input-title"
          title={tw("sri-hash-generator.inputLabel")}
        >
          <textarea
            id="sri-hash-generator-html"
            ref={htmlRef}
            value={html}
            onChange={(event) => setHtml(event.target.value)}
            aria-label={tw("sri-hash-generator.inputLabel")}
            placeholder={tw("sri-hash-generator.inputPlaceholder")}
            spellCheck={false}
            dir="ltr"
            rows={9}
            className="tp-tool-editor scrollbar-thin !mt-2 !min-h-[190px]"
          />

          <div className="mt-3">
            <span className="tp-tool-group-title">{tw("sri-hash-generator.detectedLabel")}</span>
            {resources.length === 0 ? null : (
              <ul className="tp-tool-list !mt-2">
                {resources.map((resource) => (
                  <li key={`${resource.line}-${resource.url}`}>
                    <button
                      type="button"
                      className="tp-tool-row w-full cursor-pointer text-left"
                      onClick={() => selectResource(resource)}
                    >
                      <span className="truncate">{resource.url}</span>
                      <span>{resource.tag}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="mt-3">
            <label className="tp-tool-label" htmlFor="sri-hash-generator-file">
              {tw("sri-hash-generator.fileLabel")}
            </label>
            <FileUploadButton
              id="sri-hash-generator-file"
              label={tw("sri-hash-generator.chooseFileLabel")}
              fileName={fileName || undefined}
              onChange={(file) => void handleFile(file)}
              className="mt-1"
            />
          </div>

          <div className="mt-3">
            <label className="tp-tool-label" htmlFor="sri-hash-generator-paste">
              {tw("sri-hash-generator.pasteFileLabel")}
            </label>
            <textarea
              id="sri-hash-generator-paste"
              value={pastedFile}
              onChange={(event) => handlePastedFile(event.target.value)}
              aria-label={tw("sri-hash-generator.pasteFileLabel")}
              placeholder={tw("sri-hash-generator.pasteFilePlaceholder")}
              spellCheck={false}
              dir="ltr"
              rows={6}
              className="tp-tool-editor scrollbar-thin !mt-1 !min-h-[130px]"
            />
          </div>
        </ToolPane>
      }
      result={
        <ToolPane
          id="sri-hash-generator-result-title"
          title={tw("sri-hash-generator.outputLabel")}
          result
          actions={
            <>
              <CopyButton
                text={output}
                label={tw("sri-hash-generator.copyLabel")}
                copiedLabel={tw("sri-hash-generator.copiedLabel")}
              />
              <DownloadButton
                content={output || null}
                fileName="sri-integrity.txt"
                label={tw("sri-hash-generator.downloadLabel")}
                variant="primary"
              />
            </>
          }
          footer={
            hashes ? (
              <div className="flex flex-wrap items-center gap-2">
                <ToolBadge tone="neutral">{tw("sri-hash-generator.hashedLabel")}</ToolBadge>
                {SRI_ALGORITHMS.map((name) => (
                  <ToolBadge key={name} tone={name === algorithm ? "accent" : "neutral"}>
                    {name}
                  </ToolBadge>
                ))}
              </div>
            ) : null
          }
        >
          {output ? (
            <CodeOutput showActions={false}
              code={output}
              language="html"
              label={tw("sri-hash-generator.outputLabel")}
              fileName="sri-integrity.txt"
              mimeType="text/plain;charset=utf-8"
              downloadTone="primary"
              bodyClassName="scrollbar-thin"
            />
          ) : (
            <ToolEmpty
              icon={<Lock className="h-5 w-5" aria-hidden="true" />}
              title={tw("sri-hash-generator.emptyTitle")}
              hint={tw("sri-hash-generator.emptyHint")}
            />
          )}

          {hashes ? (
            <div className="mt-3 flex flex-col gap-1.5">
              {SRI_ALGORITHMS.map((name) => (
                <div key={name} className="tp-tool-row">
                  <span>{name}</span>
                  <span className="truncate">{hashes[name]}</span>
                </div>
              ))}
            </div>
          ) : null}
        </ToolPane>
      }
      options={
        <div className="tp-tool-options-grid tp-tool-options-grid--two">
          <div className="tp-tool-group">
            <span className="tp-tool-group-title">{tw("sri-hash-generator.algorithmLabel")}</span>
            <SegmentedControl<SriAlgorithm>
              label={tw("sri-hash-generator.algorithmLabel")}
              value={algorithm}
              options={SRI_ALGORITHMS.map((name) => ({ value: name, label: name }))}
              onChange={setAlgorithm}
            />
          </div>

          <div className="tp-tool-group">
            <span className="tp-tool-group-title">{tw("sri-hash-generator.tagLabel")}</span>
            <SegmentedControl<TagKind>
              label={tw("sri-hash-generator.tagLabel")}
              value={tag}
              options={[
                { value: "script", label: tw("sri-hash-generator.tagScript") },
                { value: "link", label: tw("sri-hash-generator.tagLink") },
              ]}
              onChange={setTag}
            />
          </div>

          <div className="tp-tool-group tp-tool-group--flush">
            <label className="tp-tool-label" htmlFor="sri-hash-generator-url">
              {tw("sri-hash-generator.urlLabel")}
            </label>
            <input
              id="sri-hash-generator-url"
              type="text"
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              placeholder={tw("sri-hash-generator.urlPlaceholder")}
              spellCheck={false}
              dir="ltr"
              className="tp-tool-field"
            />
          </div>
        </div>
      }
    />
  );
}
