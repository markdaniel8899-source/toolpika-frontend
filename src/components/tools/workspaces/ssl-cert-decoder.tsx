"use client";

import { useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ShieldCheck } from "lucide-react";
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
  SAMPLE_CERTIFICATE,
  certificateBytes,
  certificateReport,
  expiryState,
  formatDate,
  readCertificate,
  type CertificateInfo,
} from "./ssl-cert-decoder.logic";

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="tp-tool-row">
      <span>{label}</span>
      <span className="!text-right">{value}</span>
    </div>
  );
}

function NameList({ label, values }: { label: string; values: string[] }) {
  if (values.length === 0) return null;
  return (
    <div className="rounded-[10px] border border-[var(--border)] bg-[var(--bg)] p-3">
      <span className="tp-tool-hint !block !mb-1.5">{label}</span>
      <div className="flex flex-wrap gap-1.5">
        {values.map((value) => (
          <span key={value} className="tp-tool-pill">
            {value}
          </span>
        ))}
      </div>
    </div>
  );
}

export default function SslCertDecoder() {
  const tw = useTranslations("tools");
  const sourceRef = useRef<HTMLTextAreaElement | null>(null);
  const [source, setSource] = useState("");

  const parsed = useMemo<{ info: CertificateInfo | null; error: string }>(() => {
    const text = source.trim();
    if (!text) return { info: null, error: "" };
    try {
      const bytes = certificateBytes(text);
      if (!bytes || bytes.length === 0) {
        return { info: null, error: tw("ssl-cert-decoder.errorNotACertificate") };
      }
      return { info: readCertificate(bytes), error: "" };
    } catch (error) {
      return {
        info: null,
        error: error instanceof Error ? error.message : tw("ssl-cert-decoder.errorNotACertificate"),
      };
    }
  }, [source, tw]);

  const info = parsed.info;
  const state = useMemo(
    () => (info ? expiryState(info.notAfter) : null),
    [info],
  );
  const report = useMemo(() => (info ? certificateReport(info) : ""), [info]);

  return (
    <ToolShell
      slug="ssl-cert-decoder"
      title={tw("ssl-cert-decoder.title")}
      icon="ShieldCheck"
      sampleLabel={tw("ssl-cert-decoder.trySample")}
      resetLabel={tw("ssl-cert-decoder.clear")}
      onSample={() => {
        setSource(SAMPLE_CERTIFICATE);
        sourceRef.current?.focus();
      }}
      onReset={() => {
        setSource("");
        sourceRef.current?.focus();
      }}
      ribbonNote={tw("ssl-cert-decoder.privacyRibbon")}
      notice={parsed.error || undefined}
      noticeTone="danger"
      input={
        <ToolPane
          id="ssl-cert-decoder-input-title"
          title={tw("ssl-cert-decoder.inputLabel")}
          hint={tw("ssl-cert-decoder.inputHint")}
          footer={
            source ? (
              <div className="flex flex-wrap items-center gap-2">
                <ToolBadge tone="neutral">
                  {tw("ssl-cert-decoder.charsLabel")}: {source.length}
                </ToolBadge>
              </div>
            ) : null
          }
        >
          <textarea
            id="ssl-cert-decoder-source"
            ref={sourceRef}
            value={source}
            onChange={(event) => setSource(event.target.value)}
            aria-label={tw("ssl-cert-decoder.inputLabel")}
            placeholder={tw("ssl-cert-decoder.inputPlaceholder")}
            spellCheck={false}
            dir="ltr"
            rows={12}
            className="tp-tool-editor scrollbar-thin !mt-2 !min-h-[240px]"
          />
        </ToolPane>
      }
      result={
        <ToolPane
          id="ssl-cert-decoder-result-title"
          title={tw("ssl-cert-decoder.outputLabel")}
          result
          actions={
            <>
              <CopyButton
                text={report}
                label={tw("ssl-cert-decoder.copyLabel")}
                copiedLabel={tw("ssl-cert-decoder.copiedLabel")}
              />
              <DownloadButton
                content={report || null}
                fileName="certificate-report.txt"
                label={tw("ssl-cert-decoder.downloadLabel")}
                variant="primary"
              />
            </>
          }
        >
          {!source.trim() ? (
            <ToolEmpty
              icon={<ShieldCheck className="h-5 w-5" aria-hidden="true" />}
              title={tw("ssl-cert-decoder.emptyTitle")}
              hint={tw("ssl-cert-decoder.emptyHint")}
            />
          ) : !info || !state ? (
            <ToolEmpty
              icon={<ShieldCheck className="h-5 w-5" aria-hidden="true" />}
              title={tw("ssl-cert-decoder.errorTitle")}
              hint={tw("ssl-cert-decoder.errorHint")}
            />
          ) : (
            <div className="tp-tool-result !gap-2" aria-live="polite">
              <HeroValue
                label={tw("ssl-cert-decoder.commonNameLabel")}
                value={info.commonName || tw("ssl-cert-decoder.noCommonName")}
                note={info.organisation || tw("ssl-cert-decoder.noOrganisation")}
              />

              <dl className="tp-tool-stats !mb-0">
                <Stat label={tw("ssl-cert-decoder.keySizeLabel")} value={info.keySizeBits || "-"} />
                <Stat label={tw("ssl-cert-decoder.versionLabel")} value={`v${info.version}`} />
                <Stat
                  label={tw("ssl-cert-decoder.daysLeftLabel")}
                  value={state.days}
                />
              </dl>

              <div className="flex flex-wrap items-center gap-2">
                <ToolBadge tone={state.tone}>{state.label}</ToolBadge>
                <ToolBadge tone="neutral">{info.signatureAlgorithm}</ToolBadge>
                <ToolBadge tone="accent">{info.publicKeyAlgorithm}</ToolBadge>
                {info.wildcard ? (
                  <ToolBadge tone="warning">{tw("ssl-cert-decoder.wildcardLabel")}</ToolBadge>
                ) : null}
              </div>

              <div className="flex flex-col gap-1.5">
                <DetailRow label={tw("ssl-cert-decoder.issuerLabel")} value={info.issuerCommonName || "-"} />
                <DetailRow label={tw("ssl-cert-decoder.serialLabel")} value={info.serialNumber || "-"} />
                <DetailRow label={tw("ssl-cert-decoder.validFromLabel")} value={formatDate(info.notBefore)} />
                <DetailRow label={tw("ssl-cert-decoder.validUntilLabel")} value={formatDate(info.notAfter)} />
                <DetailRow
                  label={tw("ssl-cert-decoder.publicKeyLabel")}
                  value={
                    info.keySizeBits > 0
                      ? `${info.publicKeyAlgorithm} ${info.keySizeBits} bit`
                      : info.publicKeyAlgorithm
                  }
                />
                {info.curve ? (
                  <DetailRow label={tw("ssl-cert-decoder.curveLabel")} value={info.curve} />
                ) : null}
              </div>

              <NameList
                label={tw("ssl-cert-decoder.dnsNamesLabel")}
                values={info.alternativeNames.dns}
              />
              <NameList label={tw("ssl-cert-decoder.ipNamesLabel")} values={info.alternativeNames.ip} />
              <NameList
                label={tw("ssl-cert-decoder.emailNamesLabel")}
                values={info.alternativeNames.email}
              />
              <NameList label={tw("ssl-cert-decoder.uriNamesLabel")} values={info.alternativeNames.uri} />
            </div>
          )}
        </ToolPane>
      }
    />
  );
}
