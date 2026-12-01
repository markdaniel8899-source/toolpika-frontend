"use client";

import { useCallback, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  CopyButton,
  DownloadButton,
  SegmentedControl,
  ToolBadge,
  ToolEmpty,
  ToolPane,
  ToolShell,
  selectClassName,
  useCopyShortcut,
} from "../workspace-ui";
import {
  base64ToBytes,
  bytesToBase64,
  bytesToHex,
  checkIterations,
  checkPassphrase,
  constantTimeEqual,
  DEFAULT_ITERATIONS,
  formatHash,
  KEY_LENGTH_OPTIONS,
  parseHash,
  PBKDF2_DIGEST_BYTES,
  PBKDF2_SALT_BYTES,
  PBKDF2_SAMPLE,
  type HashMode,
  type Pbkdf2Algorithm,
} from "./bcrypt-generator.logic";

const ERROR_ID = "tp-pbkdf2-error";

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
  stored: string;
}

interface RunResult {
  status: Status;
  issue: Issue | null;
  derived: string;
  portable: string;
  nextSalt?: string;
}

async function derivePbkdf2(
  passphrase: string,
  salt: Uint8Array,
  iterations: number,
  algorithm: Pbkdf2Algorithm,
  lengthBits: number,
): Promise<Uint8Array> {
  const material = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(passphrase),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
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
  const [keyLength, setKeyLength] = useState<number>(PBKDF2_DIGEST_BYTES);
  const [algorithm, setAlgorithm] = useState<Pbkdf2Algorithm>("SHA-256");
  const [outputFormat, setOutputFormat] = useState<OutputFormat>("base64");
  const [stored, setStored] = useState("");
  const [derived, setDerived] = useState("");
  const [portable, setPortable] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [issue, setIssue] = useState<Issue | null>(null);

  const errorText = issue
    ? `${tw(ERROR_KEYS[issue])} ${tw(FIX_KEYS[issue])}`
    : "";
  const storedKeyLength = mode === "verify" ? parseHash(stored)?.keyLength : undefined;
  const statusText =
    status === "generated"
      ? tw("bcrypt-generator.statusGenerated")
      : status === "matched"
        ? tw("bcrypt-generator.statusMatched")
        : status === "failed"
          ? tw("bcrypt-generator.statusFailed")
          : status === "error"
            ? t("error")
            : tw("bcrypt-generator.statusReady");
  const statusTone: "neutral" | "danger" | "warning" | "accent" | "success" =
    status === "matched" || status === "generated"
      ? "success"
      : status === "failed"
        ? "danger"
        : status === "error"
          ? "warning"
          : "neutral";

  useCopyShortcut(() => {
    const text = derived || portable;
    if (text) void navigator.clipboard.writeText(text);
  });

  const run = useCallback(async (input: RunInput) => {
    const id = runCounter.current + 1;
    runCounter.current = id;
    const commit = (result: RunResult) => {
      if (id !== runCounter.current) return;
      setStatus(result.status);
      setIssue(result.issue);
      setDerived(result.derived);
      setPortable(result.portable);
      if (result.nextSalt !== undefined) setSalt(result.nextSalt);
    };
    const formatBytes = (bytes: Uint8Array) =>
      input.outputFormat === "hex" ? bytesToHex(bytes) : bytesToBase64(bytes);

    const passphraseIssue = checkPassphrase(input.passphrase);
    if (passphraseIssue) {
      commit({ status: "error", issue: passphraseIssue, derived: "", portable: "" });
      return;
    }

    if (input.mode === "generate") {
      const rounds = Number(input.iterations);
      if (!checkIterations(rounds)) {
        commit({ status: "error", issue: "iterations", derived: "", portable: "" });
        return;
      }
      const supplied = input.salt.trim();
      const saltBytes = supplied
        ? base64ToBytes(supplied)
        : crypto.getRandomValues(new Uint8Array(PBKDF2_SALT_BYTES));
      if (!saltBytes) {
        commit({ status: "error", issue: "salt", derived: "", portable: "" });
        return;
      }
      const saltText = supplied || bytesToBase64(saltBytes);
      try {
        const raw = await derivePbkdf2(input.passphrase, saltBytes, rounds, input.algorithm, input.keyLength * 8);
        commit({
          status: "generated",
          issue: null,
          derived: formatBytes(raw),
          portable: formatHash({
            iterations: rounds,
            salt: saltText,
            digest: bytesToBase64(raw),
            algorithm: input.algorithm,
            keyLength: raw.byteLength,
          }),
          nextSalt: supplied ? undefined : saltText,
        });
      } catch {
        commit({ status: "error", issue: "crypto", derived: "", portable: "" });
      }
      return;
    }

    const parts = parseHash(input.stored);
    const saltBytes = parts ? base64ToBytes(parts.salt) : null;
    if (!parts || !saltBytes) {
      commit({ status: "error", issue: "hash", derived: "", portable: "" });
      return;
    }
    try {
      const raw = await derivePbkdf2(
        input.passphrase,
        saltBytes,
        parts.iterations,
        parts.algorithm,
        parts.keyLength * 8,
      );
      const matches = constantTimeEqual(bytesToBase64(raw), parts.digest);
      commit({
        status: matches ? "matched" : "failed",
        issue: null,
        derived: formatBytes(raw),
        portable: input.stored.trim(),
      });
    } catch {
      commit({ status: "error", issue: "crypto", derived: "", portable: "" });
    }
  }, []);

  const current = (patch: Partial<RunInput> = {}): RunInput => ({
    mode,
    passphrase,
    salt,
    iterations,
    keyLength,
    algorithm,
    outputFormat,
    stored,
    ...patch,
  });

  const handleClear = () => {
    runCounter.current += 1;
    setPassphrase("");
    setSalt("");
    setStored("");
    setDerived("");
    setPortable("");
    setStatus("idle");
    setIssue(null);
  };

  const handleSample = () => {
    setPassphrase(PBKDF2_SAMPLE);
    void run(current({ passphrase: PBKDF2_SAMPLE }));
  };

  const handleModeChange = (next: HashMode) => {
    runCounter.current += 1;
    setMode(next);
    setDerived("");
    setPortable("");
    setStatus("idle");
    setIssue(null);
  };

  const handleRandomSalt = () => {
    const fresh = bytesToBase64(crypto.getRandomValues(new Uint8Array(PBKDF2_SALT_BYTES)));
    setSalt(fresh);
    void run(current({ salt: fresh }));
  };

  const handleOutputFormatChange = (next: OutputFormat) => {
    setOutputFormat(next);
    void run(current({ outputFormat: next }));
  };

  return (
    <ToolShell
      slug="bcrypt-generator"
      title={tw("bcrypt-generator.title")}
      icon="KeyRound"
      sampleLabel={tw("bcrypt-generator.sampleAction")}
      resetLabel={t("clear")}
      onSample={handleSample}
      onReset={handleClear}
      ribbonNote={tw("bcrypt-generator.ribbonNote")}
      notice={errorText || undefined}
      noticeTone="danger"
      input={
        <ToolPane
          id="tp-pbkdf2-input-title"
          title={tw("bcrypt-generator.inputTitle")}
          hint={tw("bcrypt-generator.inputHint")}
          footer={
            <div className="flex flex-wrap items-center gap-2 text-[10px] font-medium text-[var(--muted)]">
              <span>{tw("bcrypt-generator.algorithmLabel")}</span>
              <strong dir="ltr">{algorithm}</strong>
              <span aria-hidden="true">•</span>
              <span>{tw("bcrypt-generator.roundsLabel")}</span>
              <strong dir="ltr">
                {mode === "generate" ? Number(iterations).toLocaleString("en-US") : tw("bcrypt-generator.fromHash")}
              </strong>
              <span aria-hidden="true">•</span>
              <span>{tw("bcrypt-generator.keyLengthLabel")}</span>
              <strong dir="ltr">
                {storedKeyLength ?? (mode === "generate" ? keyLength : tw("bcrypt-generator.fromHash"))}
              </strong>
            </div>
          }
        >
          <div className="tp-tool-group tp-tool-group--flush">
            <SegmentedControl<HashMode>
              label={tw("bcrypt-generator.modeLabel")}
              value={mode}
              options={[
                { value: "generate", label: tw("bcrypt-generator.modeGenerate") },
                { value: "verify", label: tw("bcrypt-generator.modeVerify") },
              ]}
              onChange={handleModeChange}
            />
          </div>

          <div className="tp-tool-group tp-tool-group--flush">
            <label htmlFor="tp-pbkdf2-passphrase" className="text-sm font-medium text-[var(--text)]">
              {tw("bcrypt-generator.passphraseLabel")}
            </label>
            <input
              id="tp-pbkdf2-passphrase"
              type="password"
              className={selectClassName}
              dir="ltr"
              autoComplete="new-password"
              value={passphrase}
              placeholder={tw("bcrypt-generator.passphrasePlaceholder")}
              aria-invalid={Boolean(errorText)}
              aria-describedby={errorText ? ERROR_ID : undefined}
              onChange={(event) => {
                const value = event.target.value;
                setPassphrase(value);
                void run(current({ passphrase: value }));
              }}
            />
            <p className="tp-tool-hint">{tw("bcrypt-generator.passphraseHint")}</p>
          </div>

          {mode === "generate" ? (
            <>
              <div className="tp-tool-group tp-tool-group--flush">
                <label htmlFor="tp-pbkdf2-salt" className="text-sm font-medium text-[var(--text)]">
                  {tw("bcrypt-generator.saltLabel")}
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="tp-pbkdf2-salt"
                    className={`${selectClassName} min-w-0 flex-1`}
                    dir="ltr"
                    autoComplete="off"
                    spellCheck={false}
                    value={salt}
                    placeholder={tw("bcrypt-generator.saltPlaceholder")}
                    aria-invalid={Boolean(errorText)}
                    aria-describedby={errorText ? ERROR_ID : undefined}
                    onChange={(event) => {
                      const value = event.target.value;
                      setSalt(value);
                      void run(current({ salt: value }));
                    }}
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="shrink-0"
                    onClick={handleRandomSalt}
                  >
                    {tw("bcrypt-generator.randomSalt")}
                  </Button>
                </div>
                <p className="tp-tool-hint">{tw("bcrypt-generator.saltHint")}</p>
              </div>

              <div className="tp-tool-group tp-tool-group--flush">
                <label htmlFor="tp-pbkdf2-iterations" className="text-sm font-medium text-[var(--text)]">
                  {tw("bcrypt-generator.iterationsLabel")}
                </label>
                <div className="relative">
                  <input
                    id="tp-pbkdf2-iterations"
                    type="number"
                    inputMode="numeric"
                    min={10000}
                    step={1000}
                    className={`${selectClassName} pr-20`}
                    dir="ltr"
                    value={iterations}
                    aria-invalid={Boolean(errorText)}
                    aria-describedby={errorText ? ERROR_ID : undefined}
                    onChange={(event) => {
                      const value = event.target.value;
                      setIterations(value);
                      void run(current({ iterations: value }));
                    }}
                  />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[var(--muted)]">
                    {tw("bcrypt-generator.roundsSuffix")}
                  </span>
                </div>
                <p className="tp-tool-hint">{tw("bcrypt-generator.iterationsHint")}</p>
              </div>

              <div className="tp-tool-group tp-tool-group--flush">
                <SegmentedControl<Pbkdf2Algorithm>
                  label={tw("bcrypt-generator.algorithmLabel")}
                  value={algorithm}
                  options={[
                    { value: "SHA-256", label: tw("bcrypt-generator.algorithmSha256") },
                    { value: "SHA-512", label: tw("bcrypt-generator.algorithmSha512") },
                  ]}
                  onChange={(next) => {
                    setAlgorithm(next);
                    void run(current({ algorithm: next }));
                  }}
                />
              </div>

              <details className="tp-tool-group tp-tool-group--flush">
                <summary className="tp-tool-group-title cursor-pointer">
                  {tw("bcrypt-generator.advancedOptions")}
                </summary>
                <div className="mt-3 flex flex-col gap-2">
                  <label htmlFor="tp-pbkdf2-key-length" className="text-sm font-medium text-[var(--text)]">
                    {tw("bcrypt-generator.keyLengthLabel")}
                  </label>
                  <select
                    id="tp-pbkdf2-key-length"
                    className={selectClassName}
                    value={keyLength}
                    onChange={(event) => {
                      const value = Number(event.target.value);
                      setKeyLength(value);
                      void run(current({ keyLength: value }));
                    }}
                  >
                    {KEY_LENGTH_OPTIONS.map((value) => (
                      <option key={value} value={value}>
                        {tw("bcrypt-generator.byteCount", { count: value })}
                      </option>
                    ))}
                  </select>
                  <p className="tp-tool-hint">{tw("bcrypt-generator.keyLengthHint")}</p>
                </div>
              </details>
            </>
          ) : (
            <div className="tp-tool-group tp-tool-group--flush">
              <label htmlFor="tp-pbkdf2-hash" className="text-sm font-medium text-[var(--text)]">
                {tw("bcrypt-generator.hashLabel")}
              </label>
              <textarea
                id="tp-pbkdf2-hash"
                className={`${selectClassName} tp-tool-editor`}
                dir="ltr"
                rows={4}
                value={stored}
                placeholder={tw("bcrypt-generator.hashPlaceholder")}
                spellCheck={false}
                aria-invalid={Boolean(errorText)}
                aria-describedby={errorText ? ERROR_ID : undefined}
                onChange={(event) => {
                  const value = event.target.value;
                  setStored(value);
                  void run(current({ stored: value }));
                }}
              />
              <p className="tp-tool-hint">{tw("bcrypt-generator.hashHint")}</p>
            </div>
          )}
        </ToolPane>
      }
      result={
        <ToolPane
          id="tp-pbkdf2-result-title"
          title={tw("bcrypt-generator.resultTitle")}
          hint={tw("bcrypt-generator.resultHint")}
          result
          actions={
            <div className="flex items-center gap-2">
              <CopyButton text={derived} label={t("copy")} copiedLabel={t("copied")} />
              <DownloadButton
                content={portable}
                fileName="pbkdf2-hash.txt"
                label={t("download")}
              />
            </div>
          }
          footer={
            portable ? (
              <div className="tp-meta-pill" aria-live="polite">
                <span>{tw("bcrypt-generator.portableLabel")}</span>
                <strong dir="ltr" className="truncate">{portable}</strong>
              </div>
            ) : null
          }
        >
          <div className="tp-tool-group tp-tool-group--flush">
            <div className="flex flex-wrap items-center gap-2">
              <ToolBadge tone={statusTone}>{statusText}</ToolBadge>
            </div>
            <SegmentedControl<OutputFormat>
              label={tw("bcrypt-generator.outputFormatLabel")}
              value={outputFormat}
              options={[
                { value: "base64", label: tw("bcrypt-generator.outputBase64") },
                { value: "hex", label: tw("bcrypt-generator.outputHex") },
              ]}
              onChange={handleOutputFormatChange}
            />
          </div>

          {derived ? (
            <div className="tp-tool-group tp-tool-group--flush" aria-live="polite">
              <span className="tp-tool-label">
                {mode === "verify" ? tw("bcrypt-generator.hashLabel") : tw("bcrypt-generator.derivedKeyLabel")}
              </span>
              <div className="tp-output-viewer tp-output-viewer--tinted" role="region" aria-label={tw("bcrypt-generator.derivedKeyLabel")}>
                <code dir="ltr">{derived}</code>
              </div>
            </div>
          ) : (
            <div aria-live="polite">
              <ToolEmpty
                icon={<KeyRound aria-hidden="true" />}
                title={tw("bcrypt-generator.emptyTitle")}
                hint={tw("bcrypt-generator.emptyHint")}
              />
            </div>
          )}
        </ToolPane>
      }
    />
  );
}
