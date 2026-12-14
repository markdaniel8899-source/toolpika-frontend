"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { KeyRound } from "lucide-react";
import {
  CopyButton,
  DownloadButton,
  HeroValue,
  Stat,
  ToolBadge,
  ToolEmpty,
  ToolPane,
  ToolShell,
} from "@/components/tools/workspace-ui";
import {
  SSH_SAMPLE,
  describeStrength,
  inspectPublicKey,
  type SshKeyInfo,
} from "./ssh-key-inspector.logic";

export default function SshKeyInspector() {
  const tw = useTranslations("tools");
  const sourceRef = useRef<HTMLTextAreaElement | null>(null);
  const [source, setSource] = useState("");
  const [info, setInfo] = useState<SshKeyInfo | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    const text = source.trim();
    if (!text) {
      setInfo(null);
      setError("");
      return;
    }
    const run = async () => {
      try {
        const result = await inspectPublicKey(text.split(/\r?\n/u)[0] ?? text);
        if (!cancelled) {
          setInfo(result);
          setError("");
        }
      } catch (caught) {
        if (!cancelled) {
          setInfo(null);
          setError(caught instanceof Error ? caught.message : tw("ssh-key-inspector.errorTitle"));
        }
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [source, tw]);

  const report = useMemo(() => {
    if (!info) return "";
    return [
      `Algorithm: ${info.algorithm}`,
      `Key type: ${info.algorithmName}`,
      `Key size: ${info.bits} bit`,
      ...(info.curve ? [`Curve: ${info.curve}`] : []),
      `Comment: ${info.comment || "(none)"}`,
      `SHA256 fingerprint: ${info.sha256Fingerprint}`,
      `MD5 fingerprint: ${info.md5Fingerprint}`,
    ].join("\n");
  }, [info]);

  return (
    <ToolShell
      slug="ssh-key-inspector"
      title={tw("ssh-key-inspector.title")}
      icon="KeyRound"
      sampleLabel={tw("ssh-key-inspector.trySample")}
      resetLabel={tw("ssh-key-inspector.clear")}
      onSample={() => {
        setSource(SSH_SAMPLE);
        sourceRef.current?.focus();
      }}
      onReset={() => {
        setSource("");
        sourceRef.current?.focus();
      }}
      ribbonNote={tw("ssh-key-inspector.privacyRibbon")}
      notice={error || undefined}
      noticeTone="danger"
      input={
        <ToolPane
          id="ssh-key-inspector-input-title"
          title={tw("ssh-key-inspector.inputLabel")}
          hint={tw("ssh-key-inspector.inputHint")}
          footer={
            source ? (
              <div className="flex flex-wrap items-center gap-2">
                <ToolBadge tone="neutral">
                  {tw("ssh-key-inspector.charsLabel")}: {source.length}
                </ToolBadge>
              </div>
            ) : null
          }
        >
          <textarea
            id="ssh-key-inspector-source"
            ref={sourceRef}
            value={source}
            onChange={(event) => setSource(event.target.value)}
            aria-label={tw("ssh-key-inspector.inputLabel")}
            placeholder={tw("ssh-key-inspector.inputPlaceholder")}
            spellCheck={false}
            dir="ltr"
            rows={7}
            className="tp-tool-editor scrollbar-thin !mt-2 !min-h-[150px]"
          />
        </ToolPane>
      }
      result={
        <ToolPane
          id="ssh-key-inspector-result-title"
          title={tw("ssh-key-inspector.outputLabel")}
          result
          actions={
            <>
              <CopyButton
                text={report}
                label={tw("ssh-key-inspector.copyLabel")}
                copiedLabel={tw("ssh-key-inspector.copiedLabel")}
              />
              <DownloadButton
                content={report || null}
                fileName="ssh-key-report.txt"
                label={tw("ssh-key-inspector.downloadLabel")}
                variant="primary"
              />
            </>
          }
        >
          {!source.trim() ? (
            <ToolEmpty
              icon={<KeyRound className="h-5 w-5" aria-hidden="true" />}
              title={tw("ssh-key-inspector.emptyTitle")}
              hint={tw("ssh-key-inspector.emptyHint")}
            />
          ) : !info ? (
            <ToolEmpty
              icon={<KeyRound className="h-5 w-5" aria-hidden="true" />}
              title={tw("ssh-key-inspector.errorTitle")}
              hint={tw("ssh-key-inspector.errorHint")}
            />
          ) : (
            <div className="tp-tool-result !gap-2" aria-live="polite">
              <HeroValue
                label={tw("ssh-key-inspector.algorithmLabel")}
                value={info.algorithm}
                note={info.curve || info.algorithmName}
              />

              <dl className="tp-tool-stats !mb-0">
                <Stat label={tw("ssh-key-inspector.bitsLabel")} value={info.bits || "-"} />
                <Stat label={tw("ssh-key-inspector.typeLabel")} value={info.algorithmName} />
                <Stat label={tw("ssh-key-inspector.commentLabel")} value={info.comment || "-"} />
              </dl>

              <div className="flex flex-col gap-1.5">
                <div className="tp-tool-row">
                  <span>{tw("ssh-key-inspector.sha256Label")}</span>
                  <span className="!text-right">{info.sha256Fingerprint}</span>
                </div>
                <div className="tp-tool-row">
                  <span>{tw("ssh-key-inspector.md5Label")}</span>
                  <span className="!text-right">{info.md5Fingerprint}</span>
                </div>
              </div>

              <p className="tp-tool-hint">{describeStrength(info.bits, info.algorithmName)}</p>
            </div>
          )}
        </ToolPane>
      }
    />
  );
}
