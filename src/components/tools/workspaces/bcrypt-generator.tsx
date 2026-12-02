"use client";

import { useCallback, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  ToolBadge,
  ToolPane,
  ToolShell,
  selectClassName,
} from "@/components/tools/workspace-ui";
import {
  base64ToBytes,
  bytesToBase64,
  bytesToHex,
  checkIterations,
  checkPassphrase,
  constantTimeEqual,
  DEFAULT_ITERATIONS,
  PBKDF2_DIGEST_BYTES,
  PBKDF2_SALT_BYTES,
  PBKDF2_SAMPLE,
  type HashMode,
  type Pbkdf2Algorithm,
} from "./bcrypt-generator.logic";

type Status = "idle" | "generated" | "matched" | "failed" | "error";
type Issue = "empty" | "short" | "iterations" | "salt" | "hash" | "crypto";
type OutputFormat = "hex" | "base64";

const ERROR_KEYS: Record<Issue, string> = {
  empty: "bcrypt-generator.errorEmpty",
  short: "bcrypt-generator.errorShort",
  iterations: "bcrypt-generator.errorIterations",
  salt: "bcrypt-generator.errorSalt",
  hash: "bcrypt-generator.errorHash",
  crypto: "bcrypt-generator.errorCrypto",
};
const FIX_KEYS: Record<Issue, string> = {
  empty: "bcrypt-generator.fixEmpty",
  short: "bcrypt-generator.fixShort",
  iterations: "bcrypt-generator.fixIterations",
  salt: "bcrypt-generator.fixSalt",
  hash: "bcrypt-generator.fixHashAlgorithm",
  crypto: "bcrypt-generator.fixCrypto",
};

interface RunInput {
  mode: HashMode;
  passphrase: string;
  salt: string;
  iterations: string;
  keyLength: number;
  algorithm: Pbkdf2Algorithm;
  outputFormat: OutputFormat;
  verifyKey: string;
}

async function derivePbkdf2(
  passphrase: string,
  salt: Uint8Array,
  iterations: number,
  algorithm: Pbkdf2Algorithm,
  lengthBits: number,
): Promise<Uint8Array> {
  const material = await crypto.subtle.importKey("raw", new TextEncoder().encode(passphrase), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: algorithm, salt: new Uint8Array(salt), iterations },
    material,
    lengthBits,
  );
  return new Uint8Array(bits);
}

export default function BcryptGenerator() {
  const t = useTranslations("toolUi");
  const tw = useTranslations("tools");
  const runCounter = useRef(0);
  const [mode, setMode] = useState<HashMode>("generate");
  const [passphrase, setPassphrase] = useState("");
  const [salt, setSalt] = useState("");
  const [iterations, setIterations] = useState(String(DEFAULT_ITERATIONS));
  const [algorithm, setAlgorithm] = useState<Pbkdf2Algorithm>("SHA-256");
  const [format, setFormat] = useState<OutputFormat>("hex");
  const [verifyKey, setVerifyKey] = useState("");
  const [derived, setDerived] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [issue, setIssue] = useState<Issue | null>(null);
  const [busy, setBusy] = useState(false);

  const errorText = issue ? `${tw(ERROR_KEYS[issue])} ${tw(FIX_KEYS[issue])}` : "";
  const statusText = status === "generated"
    ? tw("bcrypt-generator.statusGenerated")
    : status === "matched"
      ? tw("bcrypt-generator.statusMatched")
      : status === "failed"
        ? tw("bcrypt-generator.statusFailed")
        : status === "error"
          ? t("error")
          : "";

  const run = useCallback(async (input: RunInput) => {
    const id = runCounter.current + 1;
    runCounter.current = id;
    const commit = (next: { status: Status; issue: Issue | null; derived: string; salt?: string }) => {
      if (id !== runCounter.current) return;
      setStatus(next.status);
      setIssue(next.issue);
      setDerived(next.derived);
      if (next.salt !== undefined) setSalt(next.salt);
      setBusy(false);
    };

    const passphraseIssue = checkPassphrase(input.passphrase);
    if (passphraseIssue) {
      commit({ status: "error", issue: passphraseIssue, derived: "" });
      return;
    }

    if (input.mode === "generate") {
      const rounds = Number(input.iterations);
      if (!checkIterations(rounds)) {
        commit({ status: "error", issue: "iterations", derived: "" });
        return;
      }
      const supplied = input.salt.trim();
      const saltBytes = supplied
        ? base64ToBytes(supplied)
        : crypto.getRandomValues(new Uint8Array(PBKDF2_SALT_BYTES));
      if (!saltBytes) {
        commit({ status: "error", issue: "salt", derived: "" });
        return;
      }
      setBusy(true);
      try {
        const raw = await derivePbkdf2(input.passphrase, saltBytes, rounds, input.algorithm, PBKDF2_DIGEST_BYTES * 8);
        const text = input.outputFormat === "hex" ? bytesToHex(raw) : bytesToBase64(raw);
        commit({
          status: "generated",
          issue: null,
          derived: text,
          salt: supplied ? undefined : bytesToBase64(saltBytes),
        });
      } catch {
        commit({ status: "error", issue: "crypto", derived: "" });
      }
      return;
    }

    const rounds = Number(input.iterations);
    if (!checkIterations(rounds)) {
      commit({ status: "error", issue: "iterations", derived: "" });
      return;
    }
    const saltBytes = input.salt.trim()
      ? base64ToBytes(input.salt.trim())
      : crypto.getRandomValues(new Uint8Array(PBKDF2_SALT_BYTES));
    if (!saltBytes) {
      commit({ status: "error", issue: "salt", derived: "" });
      return;
    }
    setBusy(true);
    try {
      const raw = await derivePbkdf2(input.passphrase, saltBytes, rounds, input.algorithm, PBKDF2_DIGEST_BYTES * 8);
      const text = input.outputFormat === "hex" ? bytesToHex(raw) : bytesToBase64(raw);
      const expected = input.verifyKey.trim().toLowerCase();
      const matches = Boolean(expected) && constantTimeEqual(text.toLowerCase(), expected);
      commit({ status: matches ? "matched" : "failed", issue: null, derived: text });
    } catch {
      commit({ status: "error", issue: "crypto", derived: "" });
    }
  }, []);

  const current = (patch: Partial<RunInput> = {}): RunInput => ({
    mode,
    passphrase,
    salt,
    iterations,
    keyLength: PBKDF2_DIGEST_BYTES,
    algorithm,
    outputFormat: format,
    verifyKey,
    ...patch,
  });

  const handleSample = () => {
    setPassphrase(PBKDF2_SAMPLE);
    void run(current({ passphrase: PBKDF2_SAMPLE }));
  };

  const handleReset = () => {
    runCounter.current += 1;
    setPassphrase("");
    setSalt("");
    setVerifyKey("");
    setDerived("");
    setStatus("idle");
    setIssue(null);
  };

  const handleMode = (next: HashMode) => {
    runCounter.current += 1;
    setMode(next);
    setDerived("");
    setStatus("idle");
    setIssue(null);
  };

  const handleRandomSalt = () => {
    const fresh = bytesToBase64(crypto.getRandomValues(new Uint8Array(PBKDF2_SALT_BYTES)));
    setSalt(fresh);
    void run(current({ salt: fresh }));
  };

  return (
    <ToolShell
      slug="bcrypt-generator"
      title={tw("bcrypt-generator.title")}
      icon="KeyRound"
      sampleLabel={tw("bcrypt-generator.sampleAction")}
      resetLabel={t("clear")}
      onSample={handleSample}
      onReset={handleReset}
      ribbonNote={tw("bcrypt-generator.ribbonNote")}
      notice={errorText || undefined}
      noticeTone="danger"
      bodyClassName="tp-image-body--5-7"
      tabs={
        <div className="tp-tool-segment" role="tablist" aria-label={tw("bcrypt-generator.modeLabel")}>
          {([
            { value: "generate" as const, label: tw("bcrypt-generator.modeGenerate") },
            { value: "verify" as const, label: tw("bcrypt-generator.modeVerify") },
          ]).map((item) => (
            <button key={item.value} type="button" role="tab" aria-selected={mode === item.value} onClick={() => handleMode(item.value)}>
              {item.label}
            </button>
          ))}
        </div>
      }
      input={
        <ToolPane id="pbkdf2-input-title" title={tw("bcrypt-generator.inputTitle")}>
          <label className="flex flex-col gap-1" htmlFor="pb-pass">
            <span className="tp-tool-label">{tw("bcrypt-generator.passphraseLabel")}</span>
            <input
              id="pb-pass"
              type="text"
              className={selectClassName}
              value={passphrase}
              onChange={(event) => { setPassphrase(event.target.value); void run(current({ passphrase: event.target.value })); }}
            />
          </label>

          <div className="tp-tool-group tp-tool-group--flush">
            <label className="tp-tool-label" htmlFor="pb-salt">{tw("bcrypt-generator.saltLabel")}</label>
            <div className="relative">
              <input
                id="pb-salt"
                className={`${selectClassName} pr-32`}
                value={salt}
                onChange={(event) => { setSalt(event.target.value); void run(current({ salt: event.target.value })); }}
              />
              <Button type="button" variant="secondary" size="sm" className="absolute right-0 top-0 h-[42px] rounded-l-none" onClick={handleRandomSalt}>
                {tw("bcrypt-generator.randomSalt")}
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1" htmlFor="pb-iter">
              <span className="tp-tool-label">{tw("bcrypt-generator.iterationsLabel")}</span>
              <div className="relative">
                <input
                  id="pb-iter"
                  type="number"
                  min={1}
                  className={`${selectClassName} pr-20`}
                  value={iterations}
                  onChange={(event) => { setIterations(event.target.value); void run(current({ iterations: event.target.value })); }}
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[var(--muted)]">rounds</span>
              </div>
            </label>
            <div className="tp-tool-group tp-tool-group--flush">
              <span className="tp-tool-label">{tw("bcrypt-generator.algorithmLabel")}</span>
              <div className="tp-image-pills">
                {([
                  { value: "SHA-256" as const, label: tw("bcrypt-generator.algorithmSha256") },
                  { value: "SHA-512" as const, label: tw("bcrypt-generator.algorithmSha512") },
                ]).map((item) => (
                  <button key={item.value} type="button" className="tp-image-pill" aria-pressed={algorithm === item.value} onClick={() => { setAlgorithm(item.value); void run(current({ algorithm: item.value })); }}>
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {mode === "verify" ? (
            <label className="flex flex-col gap-1" htmlFor="pb-verify" style={{ marginTop: 14 }}>
              <span className="tp-tool-label">{tw("bcrypt-generator.verifyKey")}</span>
              <input
                id="pb-verify"
                className={selectClassName}
                value={verifyKey}
                placeholder={tw("bcrypt-generator.verifyPlaceholder")}
                onChange={(event) => { setVerifyKey(event.target.value); void run(current({ verifyKey: event.target.value })); }}
              />
            </label>
          ) : null}
        </ToolPane>
      }
      result={
        <ToolPane
          id="pbkdf2-result-title"
          title={mode === "verify" ? tw("bcrypt-generator.verifyTitle") : tw("bcrypt-generator.derivedKeyLabel")}
          actions={statusText ? <ToolBadge tone={status === "failed" || status === "error" ? "danger" : "neutral"}>{statusText}</ToolBadge> : null}
        >
          <div className="tp-image-pills">
            {([
              { value: "hex" as const, label: tw("bcrypt-generator.outputHex") },
              { value: "base64" as const, label: tw("bcrypt-generator.outputBase64") },
            ]).map((item) => (
              <button key={item.value} type="button" className="tp-image-pill" aria-pressed={format === item.value} onClick={() => { setFormat(item.value); void run(current({ outputFormat: item.value })); }}>
                {item.label}
              </button>
            ))}
          </div>

          <div className="tp-output-viewer tp-output-viewer--tinted" aria-live="polite">
            <code dir="ltr">{derived || (busy ? tw("bcrypt-generator.working") : tw("bcrypt-generator.emptyTitle"))}</code>
          </div>

          <Button type="button" onClick={() => void navigator.clipboard?.writeText(derived)} disabled={!derived}>
            {tw("bcrypt-generator.copyKey")}
          </Button>
        </ToolPane>
      }
    />
  );
}
