"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  ToolBadge,
  ToolPane,
  ToolShell,
  selectClassName,
} from "@/components/tools/workspace-ui";
import {
  applyCasing,
  hmacDigest,
  hmacErrorCode,
  toHex,
  type HmacAlgorithm,
  type HmacErrorCode,
} from "./hmac-generator.logic";

type Encoding = "hex" | "base64";

function hexToBase64(hex: string): string {
  const bytes = new Uint8Array(hex.length / 2);
  for (let index = 0; index < bytes.length; index += 1) {
    bytes[index] = Number.parseInt(hex.slice(index * 2, index * 2 + 2), 16);
  }
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

export default function HmacGenerator() {
  const tw = useTranslations("tools");
  const [message, setMessage] = useState("");
  const [secret, setSecret] = useState("");
  const [algorithm, setAlgorithm] = useState<HmacAlgorithm>("SHA-256");
  const [encoding, setEncoding] = useState<Encoding>("hex");
  const [showSecret, setShowSecret] = useState(false);
  const [digest, setDigest] = useState("");
  const [errorCode, setErrorCode] = useState<HmacErrorCode | null>(null);
  const [busy, setBusy] = useState(false);
  const requestRef = useRef(0);

  useEffect(() => {
    const id = ++requestRef.current;
    const run = async () => {
      if (!message || !secret) {
        setDigest("");
        setErrorCode(null);
        setBusy(false);
        return;
      }
      setBusy(true);
      setErrorCode(null);
      try {
        const value = await hmacDigest(message, secret, algorithm);
        if (requestRef.current !== id) return;
        setDigest(value);
      } catch (error) {
        if (requestRef.current !== id) return;
        setDigest("");
        setErrorCode(hmacErrorCode(error));
      } finally {
        if (requestRef.current === id) setBusy(false);
      }
    };
    void run();
    return () => { requestRef.current += 1; };
  }, [message, secret, algorithm]);

  const output = digest ? (encoding === "base64" ? hexToBase64(digest) : applyCasing(digest, false)) : "";
  const errorMessage = errorCode
    ? errorCode === "unsupported"
      ? tw("hmac-generator.errorUnsupported")
      : errorCode === "insecure"
        ? tw("hmac-generator.errorInsecure")
        : errorCode === "tooLarge"
          ? tw("hmac-generator.errorTooLarge")
          : tw("hmac-generator.errorFailed")
    : "";

  const handleSample = () => {
    setMessage(tw("hmac-generator.sampleMessage"));
    setSecret(tw("hmac-generator.sampleSecret"));
    setAlgorithm("SHA-256");
    setEncoding("hex");
  };

  const handleReset = () => {
    setMessage("");
    setSecret("");
    setAlgorithm("SHA-256");
    setEncoding("hex");
    setDigest("");
    setErrorCode(null);
  };

  return (
    <ToolShell
      slug="hmac-generator"
      title={tw("hmac-generator.title")}
      icon="Fingerprint"
      sampleLabel={tw("hmac-generator.trySample")}
      resetLabel={tw("hmac-generator.reset")}
      onSample={handleSample}
      onReset={handleReset}
      ribbonNote={tw("hmac-generator.ribbonNote")}
      notice={errorMessage || undefined}
      noticeTone="danger"
      bodyClassName="tp-image-body--6-6"
      input={
        <ToolPane id="hmac-input-title" title="">
          <div className="tp-tool-group tp-tool-group--flush">
            <span className="tp-tool-label">{tw("hmac-generator.messageLabel")}</span>
            <textarea
              className="tp-tool-editor"
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              spellCheck={false}
              dir="ltr"
              aria-label={tw("hmac-generator.messageLabel")}
            />
          </div>

          <div className="tp-tool-group tp-tool-group--flush">
            <span className="tp-tool-label">{tw("hmac-generator.secretKey")}</span>
            <div className="relative">
              <input
                type={showSecret ? "text" : "password"}
                className={`${selectClassName} pr-12`}
                value={secret}
                onChange={(event) => setSecret(event.target.value)}
                placeholder={tw("hmac-generator.secretPlaceholder")}
                autoComplete="off"
                spellCheck={false}
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="absolute right-1 top-1/2 -translate-y-1/2"
                aria-label={showSecret ? tw("hmac-generator.hideAction") : tw("hmac-generator.showAction")}
                onClick={() => setShowSecret((previous) => !previous)}
              >
                {showSecret ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
              </Button>
            </div>
            <Button type="button" variant="secondary" onClick={() => setSecret(toHex(crypto.getRandomValues(new Uint8Array(32)).buffer as ArrayBuffer))}>
              {tw("hmac-generator.randomKey")}
            </Button>
          </div>

          <p className="tp-tool-label">{tw("hmac-generator.algorithm")}</p>
          <div className="tp-image-pills">
            {([
              { value: "SHA-256" as const, label: tw("hmac-generator.sha256") },
              { value: "SHA-512" as const, label: tw("hmac-generator.sha512") },
              { value: "SHA-1" as const, label: tw("hmac-generator.sha1") },
            ]).map((item) => (
              <button key={item.value} type="button" className="tp-image-pill" aria-pressed={algorithm === item.value} onClick={() => setAlgorithm(item.value)}>
                {item.label}
              </button>
            ))}
          </div>
        </ToolPane>
      }
      result={
        <ToolPane
          id="hmac-result-title"
          title={tw("hmac-generator.hmacSignature")}
          actions={<ToolBadge tone="neutral">{`HMAC-${algorithm}`}</ToolBadge>}
        >
          <div className="tp-image-pills">
            {([
              { value: "hex" as const, label: tw("hmac-generator.outputHex") },
              { value: "base64" as const, label: tw("hmac-generator.outputBase64") },
            ]).map((item) => (
              <button key={item.value} type="button" className="tp-image-pill" aria-pressed={encoding === item.value} onClick={() => setEncoding(item.value)}>
                {item.label}
              </button>
            ))}
          </div>

          <div className="tp-output-viewer tp-output-viewer--tinted" aria-live="polite">
            <code dir="ltr">{output || (busy ? tw("hmac-generator.computing") : tw("hmac-generator.emptyTitle"))}</code>
          </div>

          <Button type="button" onClick={() => void navigator.clipboard?.writeText(output)} disabled={!output}>
            {tw("hmac-generator.copySignature")}
          </Button>
        </ToolPane>
      }
    />
  );
}
