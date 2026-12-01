"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ClipboardPaste, Eye, EyeOff, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  CopyButton,
  DownloadButton,
  SegmentedControl,
  ToggleSwitch,
  ToolBadge,
  ToolPane,
  ToolShell,
  useCopyShortcut,
  useDebounced,
  usePersistedOptions,
  useToolNotice,
} from "@/components/tools/workspace-ui";
import {
  DIGEST_BITS,
  applyCasing,
  hmacDigest,
  hmacErrorCode,
  toHex,
  type HmacAlgorithm,
  type HmacErrorCode,
} from "./hmac-generator.logic";

type HmacOptions = {
  algorithm: HmacAlgorithm;
  uppercase: boolean;
};

type Encoding = "hex" | "base64";

const DEFAULT_OPTIONS: HmacOptions = { algorithm: "SHA-256", uppercase: false };

/** Re-encode a lowercase hex digest as standard Base64 (of the raw bytes). */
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
  const t = useTranslations("toolUi");
  const tw = useTranslations("tools");
  const { options, update, reset: resetOptions } = usePersistedOptions(
    "toolpika:hmac-generator:options",
    DEFAULT_OPTIONS,
  );
  const { notice, showNotice, clearNotice } = useToolNotice();

  const [message, setMessage] = useState("");
  const [secret, setSecret] = useState("");
  const [digest, setDigest] = useState("");
  const [computing, setComputing] = useState(false);
  const [errorCode, setErrorCode] = useState<HmacErrorCode | null>(null);
  const [showSecret, setShowSecret] = useState(false);
  const [encoding, setEncoding] = useState<Encoding>("hex");

  const messageRef = useRef<HTMLTextAreaElement | null>(null);
  const requestRef = useRef(0);
  const debouncedMessage = useDebounced(message, 220);
  const debouncedSecret = useDebounced(secret, 220);

  const algorithm = options.algorithm;
  const uppercase = options.uppercase;

  useEffect(() => {
    return () => {
      requestRef.current += 1;
    };
  }, []);

  useEffect(() => {
    const requestId = ++requestRef.current;

    const settle = (code: HmacErrorCode | null, value = "") => {
      if (requestRef.current !== requestId) return;
      setErrorCode(code);
      setDigest(value);
      setComputing(false);
    };

    const run = async () => {
      await Promise.resolve();
      if (requestRef.current !== requestId) return;

      setDigest("");
      setErrorCode(null);

      if (!debouncedMessage || !debouncedSecret) {
        settle(null, "");
        return;
      }

      setComputing(true);
      try {
        const value = await hmacDigest(debouncedMessage, debouncedSecret, algorithm);
        settle(null, value);
      } catch (error) {
        settle(hmacErrorCode(error));
      }
    };

    void run();
  }, [algorithm, debouncedMessage, debouncedSecret]);

  const displayDigest = applyCasing(digest, uppercase);
  const shown = encoding === "base64" ? hexToBase64(digest) : displayDigest;
  const downloadContent = shown ? `${shown}\n` : null;
  const downloadName = `hmac-${algorithm.toLowerCase().replace("-", "")}.txt`;

  const copyShortcut = useCallback(() => {
    if (!shown) return;
    navigator.clipboard.writeText(shown).catch(() => {
      showNotice(tw("hmac-generator.copyUnavailable"));
    });
  }, [shown, showNotice, tw]);
  useCopyShortcut(copyShortcut);

  const errorMessage = errorCode
    ? errorCode === "unsupported"
      ? tw("hmac-generator.errorUnsupported")
      : errorCode === "insecure"
        ? tw("hmac-generator.errorInsecure")
        : errorCode === "tooLarge"
          ? tw("hmac-generator.errorTooLarge")
          : tw("hmac-generator.errorFailed")
    : "";

  const handleMessageChange = (value: string) => {
    setMessage(value);
    clearNotice();
  };

  const handleSecretChange = (value: string) => {
    setSecret(value);
    clearNotice();
  };

  const handlePaste = async () => {
    try {
      const clip = await navigator.clipboard.readText();
      if (clip) handleMessageChange(message ? `${message}\n${clip}` : clip);
    } catch {
      showNotice(tw("hmac-generator.pasteUnavailable"));
    }
    messageRef.current?.focus();
  };

  const handleClear = () => {
    handleMessageChange("");
    messageRef.current?.focus();
  };

  const handleSample = () => {
    handleMessageChange(tw("hmac-generator.sampleMessage"));
    setSecret(tw("hmac-generator.sampleSecret"));
    update({ algorithm: "SHA-256", uppercase: false });
    setEncoding("hex");
    clearNotice();
    messageRef.current?.focus();
  };

  const handleReset = () => {
    setMessage("");
    setSecret("");
    setErrorCode(null);
    setComputing(false);
    setEncoding("hex");
    resetOptions();
    clearNotice();
    messageRef.current?.focus();
  };

  const handleRandomKey = () => {
    const keyBytes = crypto.getRandomValues(new Uint8Array(32));
    const fresh = toHex(keyBytes.buffer as ArrayBuffer);
    setSecret(fresh);
    clearNotice();
  };

  const algorithmOptions: { value: HmacAlgorithm; label: string }[] = [
    { value: "SHA-256", label: tw("hmac-generator.sha256") },
    { value: "SHA-512", label: tw("hmac-generator.sha512") },
    { value: "SHA-1", label: tw("hmac-generator.sha1") },
  ];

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
      notice={notice}
      input={
        <ToolPane
          id="hmac-input-title"
          title={tw("hmac-generator.inputTitle")}
          actions={
            <div className="tp-tool-inline-actions">
              <Button type="button" size="icon" variant="ghost" aria-label={tw("hmac-generator.paste")} onClick={() => void handlePaste()}>
                <ClipboardPaste aria-hidden="true" />
              </Button>
              <Button type="button" size="icon" variant="ghost" aria-label={t("clear")} onClick={handleClear} disabled={!message}>
                <X aria-hidden="true" />
              </Button>
            </div>
          }
        >
          <div className="flex flex-col gap-1">
            <label htmlFor="hmac-message" className="tp-tool-label">
              {tw("hmac-generator.messageLabel")}
            </label>
            <textarea
              ref={messageRef}
              id="hmac-message"
              className="tp-tool-editor"
              value={message}
              onChange={(event) => handleMessageChange(event.target.value)}
              placeholder={t("startTyping")}
              spellCheck={false}
              aria-invalid={Boolean(errorMessage)}
            />
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor="hmac-secret" className="tp-tool-label">
              {tw("hmac-generator.secretLabel")}
            </label>
            <div className="relative">
              <input
                id="hmac-secret"
                type={showSecret ? "text" : "password"}
                className="tp-field-input pr-12"
                value={secret}
                onChange={(event) => handleSecretChange(event.target.value)}
                placeholder={tw("hmac-generator.secretPlaceholder")}
                autoComplete="off"
                spellCheck={false}
                aria-invalid={Boolean(errorMessage)}
              />
              <Button
                type="button"
                size="icon"
                variant="ghost"
                aria-label={showSecret ? tw("hmac-generator.hideAction") : tw("hmac-generator.showAction")}
                onClick={() => setShowSecret((previous) => !previous)}
                className="absolute right-1 top-1/2 -translate-y-1/2"
              >
                {showSecret ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
              </Button>
            </div>
            <Button type="button" size="sm" variant="secondary" onClick={handleRandomKey}>
              Random 256-bit key
            </Button>
          </div>

          <div className="tp-tool-group tp-tool-group--flush">
            <SegmentedControl<HmacAlgorithm>
              label={tw("hmac-generator.algorithm")}
              value={algorithm}
              options={algorithmOptions}
              onChange={(value) => update({ algorithm: value })}
            />
            {algorithm === "SHA-1" ? (
              <ToolBadge tone="warning">{tw("hmac-generator.sha1Warning")}</ToolBadge>
            ) : null}
            <div className="tp-check-row">
              <ToggleSwitch
                id="hmac-uppercase"
                label={tw("hmac-generator.uppercaseLabel")}
                checked={uppercase}
                onChange={() => update({ uppercase: !uppercase })}
              />
              <label htmlFor="hmac-uppercase" className="tp-check-label">
                {tw("hmac-generator.uppercaseLabel")}
              </label>
            </div>
          </div>

          {errorMessage ? (
            <p className="tp-tool-error" id="hmac-error" role="alert">
              {errorMessage}
            </p>
          ) : null}
        </ToolPane>
      }
      result={
        <ToolPane
          id="hmac-result-title"
          title={t("result")}
          result
          actions={
            <CopyButton text={shown} label={t("copy")} copiedLabel={t("copied")} />
          }
          footer={
            <div className="flex flex-wrap items-center gap-2">
              <ToolBadge tone="accent">HMAC-{algorithm}</ToolBadge>
              <ToolBadge tone="neutral">{DIGEST_BITS[algorithm]} bits</ToolBadge>
              {uppercase ? <ToolBadge tone="neutral">UPPERCASE</ToolBadge> : null}
            </div>
          }
        >
          <div className="tp-tool-group tp-tool-group--flush">
            <SegmentedControl<Encoding>
              label={t("result")}
              value={encoding}
              options={[
                { value: "hex", label: "Hex" },
                { value: "base64", label: "Base64" },
              ]}
              onChange={setEncoding}
            />
          </div>

          <div className="tp-output-viewer tp-output-viewer--tinted" dir="ltr" aria-live="polite">
            {shown ? <code>{shown}</code> : <span className="text-sm text-[var(--muted)]">{computing ? tw("hmac-generator.computing") : tw("hmac-generator.emptyTitle")}</span>}
          </div>

          <DownloadButton content={downloadContent} fileName={downloadName} label={t("download")} />
        </ToolPane>
      }
    />
  );
}
