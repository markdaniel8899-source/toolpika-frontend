"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { AlertCircle, ClipboardPaste, KeyRound, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  CodeOutput,
  SegmentedControl,
  ToolBadge,
  ToolPane,
  ToolShell,
  useDebounced,
  usePersistedOptions,
  useToolNotice,
} from "@/components/tools/workspace-ui";
import {
  SAMPLE_JWT,
  decodeJwt,
  isJwtError,
  type JwtClaim,
  type JwtDecoded,
  type JwtErrorCode,
} from "./jwt-decoder.logic";

type View = "header" | "payload" | "claims";
type TimeState = "expired" | "valid" | "future";
type JwtOptions = { view: View };

const DEFAULT_JWT_OPTIONS: JwtOptions = { view: "payload" };

/** atob is safe to call here: this component only runs in the browser. */
const atobAdapter = (value: string): string => atob(value);

function pretty(value: unknown): string {
  try {
    return JSON.stringify(value, null, 2) ?? "null";
  } catch {
    return String(value);
  }
}

function timeState(claim: JwtClaim, now: number): TimeState | null {
  if (claim.tone !== "time" || !claim.name) return null;
  const timestamp = Date.parse(claim.value);
  if (!Number.isFinite(timestamp)) return null;
  if (claim.name === "exp") return timestamp < now ? "expired" : "valid";
  if (claim.name === "nbf") return timestamp > now ? "future" : "valid";
  return null;
}

/** Signature preview painted with the same three segment colours as the token. */
function TokenSegments({ token }: { token: string }) {
  const parts = token.trim().split(".");
  if (parts.length !== 3) {
    return <span className="text-xs text-[var(--muted)]">{parts.length > 1 ? "…" : ""}</span>;
  }
  const tones = [
    "text-[var(--danger)]",
    "text-[var(--accent)]",
    "text-[#0891b2]",
  ];
  return (
    <code dir="ltr" className="block break-all font-mono text-[11px] leading-relaxed">
      {parts.map((part, index) => (
        <span key={index}>
          <span className={tones[index]}>{part}</span>
          {index < parts.length - 1 ? <span className="text-[var(--muted)]">.</span> : null}
        </span>
      ))}
    </code>
  );
}

export default function JwtDecoder() {
  const t = useTranslations("toolUi");
  const tw = useTranslations("tools");
  const [token, setToken] = useState("");
  const { options, update } = usePersistedOptions<JwtOptions>(
    "tp-jwt-decoder-options",
    DEFAULT_JWT_OPTIONS,
  );
  const { notice, showNotice, clearNotice } = useToolNotice();
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const debouncedToken = useDebounced(token);

  const claimLabel = useCallback((name?: string) => {
    switch (name) {
      case "exp":
        return tw("jwt-decoder.claimExp");
      case "iat":
        return tw("jwt-decoder.claimIat");
      case "nbf":
        return tw("jwt-decoder.claimNbf");
      case "sub":
        return tw("jwt-decoder.claimSub");
      case "iss":
        return tw("jwt-decoder.claimIss");
      case "aud":
        return tw("jwt-decoder.claimAud");
      case "jti":
        return tw("jwt-decoder.claimJti");
      case "name":
        return tw("jwt-decoder.claimName");
      case "email":
        return tw("jwt-decoder.claimEmail");
      case "scope":
        return tw("jwt-decoder.claimScope");
      default:
        return name ?? "";
    }
  }, [tw]);

  const result = useMemo(
    () => (debouncedToken.trim() ? decodeJwt(debouncedToken, atobAdapter) : null),
    [debouncedToken],
  );
  const errorCode: JwtErrorCode | null = result && isJwtError(result) ? result.code : null;
  const decoded: JwtDecoded | null = result && !isJwtError(result) ? result : null;

  const errorHint = (code: JwtErrorCode) => {
    if (code === "FORMAT") return tw("jwt-decoder.errorFormat");
    if (code === "BASE64") return tw("jwt-decoder.errorBase64");
    return tw("jwt-decoder.errorJson");
  };

  const handlePaste = useCallback(async () => {
    try {
      const clip = await navigator.clipboard.readText();
      if (clip) {
        const clean = clip.trim();
        setToken((previous) => (previous ? `${previous}\n${clean}` : clean));
      }
    } catch {
      showNotice(tw("jwt-decoder.pasteFailed"));
    }
    inputRef.current?.focus();
  }, [showNotice, tw]);

  const handleClear = useCallback(() => {
    setToken("");
    clearNotice();
    inputRef.current?.focus();
  }, [clearNotice]);

  const handleSample = useCallback(() => {
    setToken(SAMPLE_JWT);
    clearNotice();
    inputRef.current?.focus();
  }, [clearNotice]);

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
      notice={notice}
      noticeTone="danger"
      input={
        <ToolPane
          id="jwt-input-title"
          title={tw("jwt-decoder.inputTitle")}
          actions={
            <>
              <Button type="button" variant="ghost" size="sm" onClick={() => void handlePaste()}>
                <ClipboardPaste className="h-3.5 w-3.5" aria-hidden="true" />
                {tw("jwt-decoder.paste")}
              </Button>
              <Button type="button" variant="ghost" size="sm" onClick={handleClear} disabled={!token}>
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                {t("clear")}
              </Button>
            </>
          }
          footer={
            <div className="flex flex-wrap items-center gap-3 text-[10px] font-medium">
              <span className="text-[var(--danger)]">● {tw("jwt-decoder.viewHeader")}</span>
              <span className="text-[var(--accent)]">● {tw("jwt-decoder.viewPayload")}</span>
              <span className="text-[#0891b2]">● {tw("jwt-decoder.signatureLabel")}</span>
            </div>
          }
        >
          <div className="tp-tool-group tp-tool-group--flush">
            <textarea
              ref={inputRef}
              value={token}
              onChange={(event) => {
                setToken(event.target.value);
                clearNotice();
              }}
              aria-label={tw("jwt-decoder.inputTitle")}
              aria-describedby={errorCode ? "jwt-error" : undefined}
              placeholder={tw("jwt-decoder.placeholder")}
              spellCheck={false}
              dir="ltr"
              className="tp-tool-editor"
            />
            {token.trim() ? (
              <div className="tp-output-viewer tp-output-viewer--compact" role="region" aria-label={tw("jwt-decoder.resultTitle")}>
                <TokenSegments token={token} />
              </div>
            ) : null}
          </div>
          {errorCode ? (
            <p className="tp-tool-error" id="jwt-error" role="alert">
              {errorHint(errorCode)}
            </p>
          ) : null}
        </ToolPane>
      }
      result={
        <ToolPane
          id="jwt-result-title"
          title={t("result")}
          result
          actions={
            decoded || errorCode ? (
              <ToolBadge tone={decoded ? "success" : "danger"}>
                {decoded
                  ? tw("jwt-decoder.valid")
                  : tw("jwt-decoder.invalidTitle")}
              </ToolBadge>
            ) : null
          }
        >
          <div className="tp-tool-group tp-tool-group--flush">
            <SegmentedControl<View>
              label={tw("jwt-decoder.resultTitle")}
              value={options.view}
              options={[
                { value: "header", label: tw("jwt-decoder.viewHeader") },
                { value: "payload", label: tw("jwt-decoder.viewPayload") },
                { value: "claims", label: tw("jwt-decoder.viewClaims") },
              ]}
              onChange={(view) => update({ view })}
            />
          </div>

          {decoded ? (
            <div aria-live="polite" className="tp-tool-group tp-tool-group--flush">
              <p className="tp-tool-notice" role="note">
                <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                {tw("jwt-decoder.notVerifiedNotice")}
              </p>

              {options.view === "claims" ? (
                decoded.claims.length ? (
                  <ol className="tp-tool-list">
                    {decoded.claims.map((claim, index) => {
                      const state = timeState(claim, decoded.now);
                      return (
                        <li className="tp-tool-row" key={`${claim.name ?? "claim"}-${index}`}>
                          <span className="tp-tool-pill">{claimLabel(claim.name)}</span>
                          <span dir="ltr" className="truncate">{claim.value}</span>
                          {state ? (
                            <ToolBadge
                              tone={
                                state === "expired"
                                  ? "danger"
                                  : state === "future"
                                    ? "warning"
                                    : "success"
                              }
                            >
                              {state === "expired"
                                ? tw("jwt-decoder.expired")
                                : state === "future"
                                  ? tw("jwt-decoder.notYetValid")
                                  : tw("jwt-decoder.valid")}
                            </ToolBadge>
                          ) : null}
                        </li>
                      );
                    })}
                  </ol>
                ) : (
                  <p className="tp-tool-hint">{tw("jwt-decoder.claimsEmpty")}</p>
                )
              ) : (
                <CodeOutput
                  code={pretty(options.view === "header" ? decoded.header : decoded.payload)}
                  language="json"
                  storageKey={options.view === "header" ? "tp-jwt-header-view" : "tp-jwt-payload-view"}
                  label={options.view === "header" ? tw("jwt-decoder.viewHeader") : tw("jwt-decoder.viewPayload")}
                  fileName={options.view === "header" ? "jwt-header.json" : "jwt-payload.json"}
                  mimeType="application/json;charset=utf-8"
                />
              )}

              {decoded.claims.some((claim) => timeState(claim, decoded.now)) ? (
                <div className="flex flex-wrap items-center gap-2">
                  {decoded.claims.map((claim, index) => {
                    const state = timeState(claim, decoded.now);
                    if (!state) return null;
                    return (
                      <ToolBadge
                        key={`${claim.name}-${index}`}
                        tone={state === "expired" ? "danger" : state === "future" ? "warning" : "success"}
                      >
                        {claimLabel(claim.name)}: {claim.value} →{" "}
                        {state === "expired"
                          ? tw("jwt-decoder.expired")
                          : state === "future"
                            ? tw("jwt-decoder.notYetValid")
                            : tw("jwt-decoder.valid")}
                      </ToolBadge>
                    );
                  })}
                </div>
              ) : null}
            </div>
          ) : errorCode ? (
            <div className="tp-tool-empty">
              <span className="tp-tool-empty-icon" aria-hidden="true"><AlertCircle /></span>
              <span className="tp-tool-empty-title">{tw("jwt-decoder.invalidTitle")}</span>
              <p className="tp-tool-empty-hint">{errorHint(errorCode)}</p>
            </div>
          ) : (
            <div className="tp-tool-empty">
              <span className="tp-tool-empty-icon" aria-hidden="true"><KeyRound /></span>
              <span className="tp-tool-empty-title">{tw("jwt-decoder.emptyTitle")}</span>
              <p className="tp-tool-empty-hint">{tw("jwt-decoder.emptyHint")}</p>
            </div>
          )}
        </ToolPane>
      }
    />
  );
}
