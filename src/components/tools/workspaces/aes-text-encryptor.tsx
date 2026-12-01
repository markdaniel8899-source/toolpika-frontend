"use client";

import { useCallback, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Eye, EyeOff, Lock } from "lucide-react";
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
  AES_ITERATIONS,
  AES_IV_BYTES,
  AES_SALT_BYTES,
  AES_SAMPLE,
  base64ToBytes,
  bytesToBase64,
  checkAesInput,
  formatAesPayload,
  parseAesPayload,
  type AesIssue,
  type AesMode,
} from "./aes-text-encryptor.logic";

const ERROR_ID = "tp-aes-error";
type KeySize = "256" | "128";
const KEY_SIZES: KeySize[] = ["256", "128"];

const ERROR_KEYS: Record<AesIssue, string> = {
  emptyText: "aes-text-encryptor.errorEmptyText",
  shortPassphrase: "aes-text-encryptor.errorShortPassphrase",
  format: "aes-text-encryptor.errorFormat",
  base64: "aes-text-encryptor.errorBase64",
  failed: "aes-text-encryptor.errorFailed",
};
const FIX_KEYS: Record<AesIssue, string> = {
  emptyText: "aes-text-encryptor.fixEmptyText",
  shortPassphrase: "aes-text-encryptor.fixShortPassphrase",
  format: "aes-text-encryptor.fixFormat",
  base64: "aes-text-encryptor.fixBase64",
  failed: "aes-text-encryptor.fixFailed",
};

type Status = "idle" | "encrypted" | "decrypted" | "error";
type AesView = "combined" | "json";

interface RunInput {
  mode: AesMode;
  text: string;
  passphrase: string;
  keyBits: number;
}

const keySizeValue = (size: KeySize): number => Number(size);

interface RunOutput {
  status: Status;
  issue: AesIssue | null;
  combined: string;
  json: string;
}

async function deriveAesKey(passphrase: string, salt: Uint8Array, keyBits: number): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(passphrase),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt: new Uint8Array(salt), iterations: AES_ITERATIONS },
    material,
    { name: "AES-GCM", length: keyBits },
    false,
    ["encrypt", "decrypt"],
  );
}

export default function AesTextEncryptor() {
  const t = useTranslations("toolUi");
  const tw = useTranslations("tools");
  const textRef = useRef<HTMLTextAreaElement | null>(null);
  const runCounter = useRef(0);
  const [mode, setMode] = useState<AesMode>("encrypt");
  const [text, setText] = useState("");
  const [passphrase, setPassphrase] = useState("");
  const [showPassphrase, setShowPassphrase] = useState(false);
  const [keySize, setKeySize] = useState<KeySize>("256");
  const keyBits = keySizeValue(keySize);
  const [view, setView] = useState<AesView>("combined");
  const [combined, setCombined] = useState("");
  const [jsonView, setJsonView] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [issue, setIssue] = useState<AesIssue | null>(null);

  const errorText = issue
    ? `${tw(ERROR_KEYS[issue])} ${tw(FIX_KEYS[issue])}`
    : "";
  const statusText =
    status === "encrypted"
      ? tw("aes-text-encryptor.statusEncrypted")
      : status === "decrypted"
        ? tw("aes-text-encryptor.statusDecrypted")
        : status === "error"
          ? t("error")
          : "";
  const output = view === "json" ? jsonView : combined;
  const emptyHint =
    mode === "encrypt"
      ? tw("aes-text-encryptor.readyToEncrypt")
      : tw("aes-text-encryptor.readyToDecrypt");

  useCopyShortcut(() => {
    if (output) void navigator.clipboard.writeText(output);
  });

  const run = useCallback(async (input: RunInput) => {
    const id = runCounter.current + 1;
    runCounter.current = id;
    const commit = (next: RunOutput) => {
      if (id !== runCounter.current) return;
      setStatus(next.status);
      setIssue(next.issue);
      setCombined(next.combined);
      setJsonView(next.json);
    };

    const problem = checkAesInput(input.mode, input.text, input.passphrase);
    if (problem) {
      commit({ status: "error", issue: problem, combined: "", json: "" });
      return;
    }

    try {
      if (input.mode === "encrypt") {
        const salt = crypto.getRandomValues(new Uint8Array(AES_SALT_BYTES));
        const iv = crypto.getRandomValues(new Uint8Array(AES_IV_BYTES));
        const key = await deriveAesKey(input.passphrase, salt, input.keyBits);
        const cipher = await crypto.subtle.encrypt(
          { name: "AES-GCM", iv: new Uint8Array(iv) },
          key,
          new TextEncoder().encode(input.text),
        );
        const saltText = bytesToBase64(salt);
        const ivText = bytesToBase64(iv);
        const cipherText = bytesToBase64(new Uint8Array(cipher));
        commit({
          status: "encrypted",
          issue: null,
          combined: formatAesPayload({ salt: saltText, iv: ivText, cipher: cipherText }),
          json: JSON.stringify({ v: 1, salt: saltText, iv: ivText, data: cipherText }, null, 2),
        });
        return;
      }

      const payload = parseAesPayload(input.text);
      const salt = payload ? base64ToBytes(payload.salt) : null;
      const iv = payload ? base64ToBytes(payload.iv) : null;
      const cipher = payload ? base64ToBytes(payload.cipher) : null;
      if (!payload || !salt || !iv || !cipher) {
        commit({ status: "error", issue: "format", combined: "", json: "" });
        return;
      }
      const key = await deriveAesKey(input.passphrase, salt, input.keyBits);
      const plain = await crypto.subtle.decrypt(
        { name: "AES-GCM", iv: new Uint8Array(iv) },
        key,
        new Uint8Array(cipher),
      );
      const plainText = new TextDecoder().decode(plain);
      commit({ status: "decrypted", issue: null, combined: plainText, json: plainText });
    } catch {
      commit({ status: "error", issue: "failed", combined: "", json: "" });
    }
  }, []);

  const current = (patch: Partial<RunInput> = {}): RunInput => ({
    mode,
    text,
    passphrase,
    keyBits,
    ...patch,
  });

  const handleClear = () => {
    runCounter.current += 1;
    setText("");
    setPassphrase("");
    setCombined("");
    setJsonView("");
    setStatus("idle");
    setIssue(null);
    textRef.current?.focus();
  };

  const handleSample = () => {
    setMode("encrypt");
    setText(AES_SAMPLE);
    const samplePassphrase = tw("aes-text-encryptor.samplePassphrase");
    setPassphrase(samplePassphrase);
    setKeySize("256");
    setView("combined");
    void run({ mode: "encrypt", text: AES_SAMPLE, passphrase: samplePassphrase, keyBits: 256 });
    textRef.current?.focus();
  };

  const handleModeChange = (next: AesMode) => {
    setMode(next);
    setCombined("");
    setJsonView("");
    setStatus("idle");
    setIssue(null);
    if (text.trim() && passphrase) void run(current({ mode: next }));
  };

  return (
    <ToolShell
      slug="aes-text-encryptor"
      title={tw("aes-text-encryptor.title")}
      icon="Lock"
      sampleLabel={tw("aes-text-encryptor.sampleAction")}
      resetLabel={t("clear")}
      onSample={handleSample}
      onReset={handleClear}
      ribbonNote={tw("aes-text-encryptor.ribbonNote")}
      notice={errorText || undefined}
      noticeTone="danger"
      input={
        <ToolPane
          id="tp-aes-input-title"
          title={mode === "encrypt"
            ? tw("aes-text-encryptor.plaintextLabel")
            : tw("aes-text-encryptor.cipherTextLabel")}
          hint={tw("aes-text-encryptor.inputHint")}
        >
          <div className="tp-tool-group tp-tool-group--flush">
            <SegmentedControl<AesMode>
              label={tw("aes-text-encryptor.modeLabel")}
              value={mode}
              options={[
                { value: "encrypt", label: tw("aes-text-encryptor.modeEncrypt") },
                { value: "decrypt", label: tw("aes-text-encryptor.modeDecrypt") },
              ]}
              onChange={handleModeChange}
            />
          </div>

          <div className="tp-tool-group tp-tool-group--flush">
            <textarea
              id="tp-aes-text"
              ref={textRef}
              className="tp-tool-editor"
              rows={6}
              dir="ltr"
              value={text}
              placeholder={tw("aes-text-encryptor.textPlaceholder")}
              aria-invalid={Boolean(errorText)}
              aria-describedby={errorText ? ERROR_ID : undefined}
              spellCheck={false}
              onChange={(event) => {
                const value = event.target.value;
                setText(value);
                void run(current({ text: value }));
              }}
            />
          </div>

          <div className="tp-tool-group tp-tool-group--flush">
            <label htmlFor="tp-aes-passphrase" className="text-sm font-medium text-[var(--text)]">
              {tw("aes-text-encryptor.passphraseLabel")}
            </label>
            <div className="relative">
              <input
                id="tp-aes-passphrase"
                type={showPassphrase ? "text" : "password"}
                className={`${selectClassName} pr-12`}
                dir="ltr"
                autoComplete="new-password"
                value={passphrase}
                placeholder={tw("aes-text-encryptor.passphrasePlaceholder")}
                aria-invalid={Boolean(errorText)}
                aria-describedby={errorText ? ERROR_ID : undefined}
                onChange={(event) => {
                  const value = event.target.value;
                  setPassphrase(value);
                  void run(current({ passphrase: value }));
                }}
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="absolute right-1 top-1/2 -translate-y-1/2"
                aria-label={showPassphrase
                  ? tw("aes-text-encryptor.hideAction")
                  : tw("aes-text-encryptor.showAction")}
                onClick={() => setShowPassphrase((previous) => !previous)}
              >
                {showPassphrase ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
              </Button>
            </div>
            <p className="tp-tool-hint">{tw("aes-text-encryptor.passphraseHint")}</p>
          </div>

          <div className="tp-tool-group tp-tool-group--flush">
            <SegmentedControl<KeySize>
              label={tw("aes-text-encryptor.keySizeLabel")}
              value={keySize}
              options={KEY_SIZES.map((size) => ({
                value: size,
                label: tw(size === "256" ? "aes-text-encryptor.aes256Label" : "aes-text-encryptor.aes128Label"),
              }))}
              onChange={(size) => {
                setKeySize(size);
                void run(current({ keyBits: keySizeValue(size) }));
              }}
            />
            <p className="tp-tool-hint">{tw("aes-text-encryptor.algorithmNote")}</p>
          </div>
        </ToolPane>
      }
      result={
        <ToolPane
          id="tp-aes-result-title"
          title={tw("aes-text-encryptor.resultTitle")}
          hint={tw("aes-text-encryptor.resultHint")}
          result
          actions={
            <div className="flex items-center gap-2">
              <CopyButton text={output} label={t("copy")} copiedLabel={t("copied")} />
              <DownloadButton
                content={output}
                fileName={mode === "encrypt" ? "encrypted-payload.txt" : "decrypted-text.txt"}
                label={t("download")}
              />
            </div>
          }
          footer={
            <div className="flex flex-wrap items-center gap-2">
              <ToolBadge tone="accent">
                {keyBits === 256
                  ? tw("aes-text-encryptor.aes256Label")
                  : tw("aes-text-encryptor.aes128Label")}
              </ToolBadge>
              {statusText ? (
                <ToolBadge tone={status === "error" ? "danger" : "success"}>{statusText}</ToolBadge>
              ) : null}
            </div>
          }
        >
          <div className="tp-tool-group tp-tool-group--flush">
            <SegmentedControl<AesView>
              label={tw("aes-text-encryptor.resultTitle")}
              value={view}
              options={[
                { value: "combined", label: tw("aes-text-encryptor.viewCombined") },
                { value: "json", label: tw("aes-text-encryptor.viewJson") },
              ]}
              onChange={setView}
            />
          </div>

          {output ? (
            <div className="tp-tool-group tp-tool-group--flush" aria-live="polite">
              <div className="tp-output-viewer tp-output-viewer--tinted" role="region" aria-label={tw("aes-text-encryptor.resultTitle")}>
                <code dir="ltr">{output}</code>
              </div>
              <Button type="button" onClick={() => void run(current())}>
                {mode === "encrypt"
                  ? tw("aes-text-encryptor.modeEncrypt")
                  : tw("aes-text-encryptor.modeDecrypt")}
              </Button>
            </div>
          ) : (
            <div className="tp-tool-group tp-tool-group--flush" aria-live="polite">
              <ToolEmpty
                icon={<Lock aria-hidden="true" />}
                title={tw("aes-text-encryptor.emptyTitle")}
                hint={emptyHint}
              />
              <Button type="button" onClick={() => void run(current())} disabled={!text.trim() || !passphrase}>
                {mode === "encrypt"
                  ? tw("aes-text-encryptor.modeEncrypt")
                  : tw("aes-text-encryptor.modeDecrypt")}
              </Button>
            </div>
          )}
        </ToolPane>
      }
    />
  );
}
