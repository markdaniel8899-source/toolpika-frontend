"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ClipboardPaste } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  CopyButton,
  ToolBadge,
  ToolPane,
  ToolShell,
  useDebounced,
} from "@/components/tools/workspace-ui";
import {
  SAMPLE_JWT,
  decodeJwt,
  isJwtError,
  type JwtClaim,
  type JwtDecoded,
  type JwtErrorCode,
} from "./jwt-decoder.logic";

/** atob is safe here: this component only runs in the browser. */
const atobAdapter = (value: string): string => atob(value);

function pretty(value: unknown): string {
  try {
    return JSON.stringify(value, null, 2) ?? "null";
  } catch {
    return String(value);
  }
}

function timeState(claim: JwtClaim, now: number): "expired" | "future" | "valid" | null {
  if (claim.tone !== "time" || !claim.name) return null;
  const timestamp = Date.parse(claim.value);
  if (!Number.isFinite(timestamp)) return null;
  if (claim.name === "exp") return timestamp < now ? "expired" : "valid";
  if (claim.name === "nbf") return timestamp > now ? "future" : "valid";
  return null;
}

/** Three colour-coded segments with production tokens. */
function TokenSegments({ parts }: { parts: string[] }) {
  if (parts.length !== 3) return <span className="text-xs text-[var(--muted)]">—</span>;
  const tones = ["text-[var(--danger)]", "text-[var(--accent)]", "text-[var(--info)]"];
  return (
    <code dir="ltr" className="block break-all font-mono text-[11px] leading-relaxed">
      {parts.map((part, index) => (
        <span key={index}>
          <span className={tones[index]}>{part}</span>
          {index < 2 ? <span className="text-[var(--muted)]">.</span> : null}
        </span>
      ))}
    </code>
  );
}

export default function JwtDecoder() {
  const t = useTranslations("toolUi");
  const tw = useTranslations("tools");
  const [token, setToken] = useState("");
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const debounced = useDebounced(token);

  const claimLabel = useCallback((name?: string) => {
    switch (name) {
      case "exp": return tw("jwt-decoder.claimExp");
      case "iat": return tw("jwt-decoder.claimIat");
      case "nbf": return tw("jwt-decoder.claimNbf");
      case "sub": return tw("jwt-decoder.claimSub");
      case "iss": return tw("jwt-decoder.claimIss");
      case "aud": return tw("jwt-decoder.claimAud");
      case "jti": return tw("jwt-decoder.claimJti");
      case "name": return tw("jwt-decoder.claimName");
      case "email": return tw("jwt-decoder.claimEmail");
      case "scope": return tw("jwt-decoder.claimScope");
      default: return name ?? "";
    }
  }, [tw]);

  const result = useMemo(
    () => (debounced.trim() ? decodeJwt(debounced, atobAdapter) : null),
    [debounced],
  );
  const errorCode: JwtErrorCode | null = result && isJwtError(result) ? result.code : null;
  const decoded: JwtDecoded | null = result && !isJwtError(result) ? result : null;

  const errorHint = (code: JwtErrorCode) => code === "FORMAT"
    ? tw("jwt-decoder.errorFormat")
    : code === "BASE64"
      ? tw("jwt-decoder.errorBase64")
      : tw("jwt-decoder.errorJson");

  const handlePaste = async () => {
    try {
      const clip = await navigator.clipboard.readText();
      if (clip) setToken((previous) => (previous ? `${previous}\n${clip.trim()}` : clip.trim()));
    } catch { /* Clipboard access may be blocked. */ }
    inputRef.current?.focus();
  };

  const handleSample = () => {
    setToken(SAMPLE_JWT);
    inputRef.current?.focus();
  };

  const handleClear = () => {
    setToken("");
    inputRef.current?.focus();
  };

  return (
    <ToolShell
      slug="jwt-decoder"
      title={tw("jwt-decoder.title")}
      icon="KeyRound"
      sampleLabel={tw("jwt-decoder.trySample")}
      resetLabel={tw("jwt-decoder.reset")}
      onSample={handleSample}
      onReset={handleClear}
      ribbonNote={tw("jwt-decoder.ribbonNote")}
      bodyClassName="tp-image-body--6-6"
      input={
        <ToolPane
          id="jwt-input-title"
          title={tw("jwt-decoder.encodedToken")}
          actions={
            <Button type="button" variant="secondary" size="sm" onClick={() => void handlePaste()}>
              <ClipboardPaste className="h-3.5 w-3.5" aria-hidden="true" />
              {tw("jwt-decoder.paste")}
            </Button>
          }
        >
          <textarea
            ref={inputRef}
            value={token}
            onChange={(event) => setToken(event.target.value)}
            aria-label={tw("jwt-decoder.encodedToken")}
            placeholder={tw("jwt-decoder.placeholder")}
            spellCheck={false}
            dir="ltr"
            className="tp-tool-editor"
          />

          <p className="tp-tool-label" style={{ marginTop: 16 }}>{tw("jwt-decoder.segmentMap")}</p>
          <div className="tp-output-viewer tp-output-viewer--compact" role="region" aria-label={tw("jwt-decoder.segmentMap")}>
            {decoded?.parts ? <TokenSegments parts={[decoded.parts.header, decoded.parts.payload, decoded.parts.signature]} /> : (
              <span className="text-xs text-[var(--muted)]">{tw("jwt-decoder.waitingToken")}</span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[10px] font-bold">
            <span className="text-[var(--danger)]">● {tw("jwt-decoder.viewHeader")}</span>
            <span className="text-[var(--accent)]">● {tw("jwt-decoder.viewPayload")}</span>
            <span className="text-[var(--info)]">● {tw("jwt-decoder.signatureLabel")}</span>
          </div>

          {errorCode ? <p className="tp-tool-error" role="alert">{errorHint(errorCode)}</p> : null}
        </ToolPane>
      }
      result={
        <ToolPane
          id="jwt-result-title"
          title={tw("jwt-decoder.inspector")}
          actions={
            <ToolBadge tone={decoded ? "neutral" : errorCode ? "danger" : "neutral"}>
              {decoded
                ? tw("jwt-decoder.valid")
                : errorCode
                  ? tw("jwt-decoder.invalidTitle")
                  : tw("jwt-decoder.waitingToken")}
            </ToolBadge>
          }
        >
          <div className="tp-tool-group tp-tool-group--flush">
            <div className="tp-tool-pane-head">
              <span className="tp-tool-label">{tw("jwt-decoder.viewHeader")}</span>
              <CopyButton text={decoded ? pretty(decoded.header) : ""} label={t("copy")} copiedLabel={t("copied")} />
            </div>
            <div className="tp-output-viewer tp-output-viewer--compact" aria-live="polite">
              <code dir="ltr">{decoded ? pretty(decoded.header) : "{}"}</code>
            </div>
          </div>

          <div className="tp-tool-group tp-tool-group--flush">
            <div className="tp-tool-pane-head">
              <span className="tp-tool-label">{tw("jwt-decoder.viewPayload")}</span>
              <CopyButton text={decoded ? pretty(decoded.payload) : ""} label={t("copy")} copiedLabel={t("copied")} />
            </div>
            <div className="tp-output-viewer tp-output-viewer--compact" aria-live="polite">
              <code dir="ltr">{decoded ? pretty(decoded.payload) : "{}"}</code>
            </div>
            {decoded ? (
              <div className="flex flex-wrap items-center gap-2">
                {decoded.claims.map((claim, index) => {
                  const state = timeState(claim, decoded.now);
                  if (!state) return null;
                  return (
                    <ToolBadge key={`${claim.name}-${index}`} tone={state === "expired" ? "danger" : state === "future" ? "warning" : "neutral"}>
                      {claimLabel(claim.name)}: {claim.value} → {state === "expired" ? tw("jwt-decoder.expired") : state === "future" ? tw("jwt-decoder.notYetValid") : tw("jwt-decoder.valid")}
                    </ToolBadge>
                  );
                })}
              </div>
            ) : null}
          </div>

          <div className="tp-tool-group tp-tool-group--flush">
            <div className="tp-tool-pane-head">
              <span className="tp-tool-label">{tw("jwt-decoder.signatureLabel")}</span>
              <CopyButton text={decoded?.signature ?? ""} label={t("copy")} copiedLabel={t("copied")} />
            </div>
            <div className="tp-output-viewer tp-output-viewer--compact" aria-live="polite">
              <code dir="ltr">{decoded?.signature ?? "—"}</code>
            </div>
          </div>
        </ToolPane>
      }
    />
  );
}
