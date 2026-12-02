"use client";

import { useCallback, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  ToolBadge,
  ToolPane,
  ToolShell,
  selectClassName,
  useCopyShortcut,
} from "@/components/tools/workspace-ui";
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

type View = "combined" | "json";
type KeySize = "256" | "128";

async function deriveAesKey(passphrase: string, salt: Uint8Array, keyBits: number): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey("raw", new TextEncoder().encode(passphrase), "PBKDF2", false, ["deriveKey"]);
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
  const [text, setText] = useState(AES_SAMPLE);
  const [passphrase, setPassphrase] = useState("");
  const [showPassphrase, setShowPassphrase] = useState(false);
  const [keySize, setKeySize] = useState<KeySize>("256");
  const [view, setView] = useState<View>("combined");
  const [combined, setCombined] = useState("");
  const [jsonView, setJsonView] = useState("");
  const [issue, setIssue] = useState<AesIssue | null>(null);
  const [busy, setBusy] = useState(false);

  const output = view === "json" ? jsonView : combined;
  const errorText = issue ? `${tw(ERROR_KEYS[issue])} ${tw(FIX_KEYS[issue])}` : "";

  useCopyShortcut(() => {
    if (output) void navigator.clipboard.writeText(output);
  });

  const run = useCallback(async (nextMode: AesMode, nextText: string, nextPassphrase: string, nextKeyBits: number) => {
    const id = runCounter.current + 1;
    runCounter.current = id;
    setBusy(true);
    setIssue(null);
    setCombined("");
    setJsonView("");
    const problem = checkAesInput(nextMode, nextText, nextPassphrase);
    if (problem) {
      setIssue(problem);
      setBusy(false);
      return;
    }
    try {
      if (nextMode === "encrypt") {
        const salt = crypto.getRandomValues(new Uint8Array(AES_SALT_BYTES));
        const iv = crypto.getRandomValues(new Uint8Array(AES_IV_BYTES));
        const key = await deriveAesKey(nextPassphrase, salt, nextKeyBits);
        const cipher = await crypto.subtle.encrypt({ name: "AES-GCM", iv: new Uint8Array(iv) }, key, new TextEncoder().encode(nextText));
        const saltText = bytesToBase64(salt);
        const ivText = bytesToBase64(iv);
        const cipherText = bytesToBase64(new Uint8Array(cipher));
        if (id !== runCounter.current) return;
        setCombined(formatAesPayload({ salt: saltText, iv: ivText, cipher: cipherText }));
        setJsonView(JSON.stringify({ v: 1, salt: saltText, iv: ivText, data: cipherText }, null, 2));
      } else {
        const payload = parseAesPayload(nextText);
        const salt = payload ? base64ToBytes(payload.salt) : null;
        const iv = payload ? base64ToBytes(payload.iv) : null;
        const cipher = payload ? base64ToBytes(payload.cipher) : null;
        if (!payload || !salt || !iv || !cipher) {
          setIssue("format");
          setBusy(false);
          return;
        }
        const key = await deriveAesKey(nextPassphrase, salt, nextKeyBits);
        const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: new Uint8Array(iv) }, key, new Uint8Array(cipher));
        const text = new TextDecoder().decode(plain);
        if (id !== runCounter.current) return;
        setCombined(text);
        setJsonView(text);
      }
    } catch {
      if (id === runCounter.current) setIssue("failed");
    } finally {
      if (id === runCounter.current) setBusy(false);
    }
  }, []);

  const current = () => ({ mode, text, passphrase, keyBits: Number(keySize) });

  const handleSample = () => {
    const pass = tw("aes-text-encryptor.samplePassphrase");
    setMode("encrypt");
    setText(AES_SAMPLE);
    setPassphrase(pass);
    setView("combined");
    void run("encrypt", AES_SAMPLE, pass, 256);
    textRef.current?.focus();
  };

  const handleReset = () => {
    runCounter.current += 1;
    setText("");
    setPassphrase("");
    setCombined("");
    setJsonView("");
    setIssue(null);
    setView("combined");
  };

  const handleMode = (next: AesMode) => {
    setMode(next);
    setCombined("");
    setJsonView("");
    setIssue(null);
    setView("combined");
  };

  return (
    <ToolShell
      slug="aes-text-encryptor"
      title={tw("aes-text-encryptor.title")}
      icon="Lock"
      sampleLabel={tw("aes-text-encryptor.sampleAction")}
      resetLabel={t("clear")}
      onSample={handleSample}
      onReset={handleReset}
      ribbonNote={tw("aes-text-encryptor.ribbonNote")}
      notice={errorText || undefined}
      noticeTone="danger"
      bodyClassName="tp-image-body--6-6"
      tabs={
        <div className="tp-tool-segment" role="tablist" aria-label={tw("aes-text-encryptor.modeLabel")}>
          {([
            { value: "encrypt" as const, label: tw("aes-text-encryptor.modeEncrypt") },
            { value: "decrypt" as const, label: tw("aes-text-encryptor.modeDecrypt") },
          ]).map((item) => (
            <button key={item.value} type="button" role="tab" aria-selected={mode === item.value} onClick={() => handleMode(item.value)}>
              {item.label}
            </button>
          ))}
        </div>
      }
      input={
        <ToolPane id="aes-input-title" title={mode === "encrypt" ? tw("aes-text-encryptor.plaintextLabel") : tw("aes-text-encryptor.cipherTextLabel")}>
          <div className="tp-tool-group tp-tool-group--flush">
            <textarea
              id="aes-text"
              ref={textRef}
              className="tp-tool-editor"
              rows={6}
              dir="ltr"
              value={text}
              onChange={(event) => setText(event.target.value)}
              spellCheck={false}
              aria-label={tw("aes-text-encryptor.plaintextLabel")}
            />
          </div>

          <div className="tp-tool-group tp-tool-group--flush">
            <span className="tp-tool-label">{tw("aes-text-encryptor.passphraseLabel")}</span>
            <div className="relative">
              <input
                id="aes-passphrase"
                type={showPassphrase ? "text" : "password"}
                className={`${selectClassName} pr-12`}
                value={passphrase}
                onChange={(event) => setPassphrase(event.target.value)}
                placeholder={tw("aes-text-encryptor.passphrasePlaceholder")}
                autoComplete="new-password"
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="absolute right-1 top-1/2 -translate-y-1/2"
                aria-label={showPassphrase ? tw("aes-text-encryptor.hideAction") : tw("aes-text-encryptor.showAction")}
                onClick={() => setShowPassphrase((previous) => !previous)}
              >
                {showPassphrase ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
              </Button>
            </div>
          </div>

          <p className="tp-tool-label">{tw("aes-text-encryptor.keySizeLabel")}</p>
          <div className="tp-image-pills">
            {([
              { value: "256" as const, label: tw("aes-text-encryptor.aes256Label") },
              { value: "128" as const, label: tw("aes-text-encryptor.aes128Label") },
            ]).map((item) => (
              <button key={item.value} type="button" className="tp-image-pill" aria-pressed={keySize === item.value} onClick={() => setKeySize(item.value)}>
                {item.label}
              </button>
            ))}
          </div>
          <p className="tp-tool-hint">{tw("aes-text-encryptor.keyNote")}</p>
        </ToolPane>
      }
      result={
        <ToolPane
          id="aes-result-title"
          title={mode === "encrypt" ? tw("aes-text-encryptor.encryptedPayload") : tw("aes-text-encryptor.decryptedPlaintext")}
          actions={<ToolBadge tone="neutral">{`AES-${keySize}-GCM`}</ToolBadge>}
        >
          <div className="tp-image-pills">
            {([
              { value: "combined" as const, label: tw("aes-text-encryptor.viewCombined") },
              { value: "json" as const, label: tw("aes-text-encryptor.viewJson") },
            ]).map((item) => (
              <button key={item.value} type="button" className="tp-image-pill" aria-pressed={view === item.value} onClick={() => setView(item.value)}>
                {item.label}
              </button>
            ))}
          </div>

          <div className="tp-output-viewer tp-output-viewer--tinted" aria-live="polite">
            <code dir="ltr">{output || (busy ? tw("aes-text-encryptor.working") : mode === "encrypt" ? tw("aes-text-encryptor.readyToEncrypt") : tw("aes-text-encryptor.readyToDecrypt"))}</code>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" onClick={() => { const c = current(); void run(c.mode, c.text, c.passphrase, c.keyBits); }}>
              {mode === "encrypt" ? tw("aes-text-encryptor.modeEncrypt") : tw("aes-text-encryptor.modeDecrypt")}
            </Button>
            <Button type="button" variant="secondary" onClick={() => void navigator.clipboard?.writeText(output)} disabled={!output}>
              {t("copy")}
            </Button>
          </div>
        </ToolPane>
      }
    />
  );
}
