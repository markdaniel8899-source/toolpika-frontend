"use client";

import { useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Check, Eye, EyeOff, Shield, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  NumberStepper,
  ToolBadge,
  ToolEmpty,
  ToolPane,
  ToolShell,
  selectClassName,
  usePersistedOptions,
} from "../workspace-ui";
import {
  assessPassword,
  BAND_LABEL_KEYS,
  BAND_TONES,
  CHECK_KEYS,
  DEFAULT_MIN_LENGTH,
  PASSWORD_SAMPLE,
  TIP_KEYS,
  type TipId,
} from "./password-strength-checker.logic";

const DEFAULTS = { minLength: DEFAULT_MIN_LENGTH };

const TONE_COLORS: Record<(typeof BAND_TONES)[keyof typeof BAND_TONES], string> = {
  neutral: "var(--border)",
  danger: "var(--danger)",
  warning: "var(--warning)",
  accent: "var(--accent)",
  success: "var(--success)",
};

/** Offline crack-time tier, mirroring the blueprint's GPU-cluster card. */
function crackKey(entropyBits: number): string {
  if (entropyBits >= 100) return "crackCenturies";
  if (entropyBits >= 80) return "crackYears";
  if (entropyBits >= 60) return "crackMonths";
  if (entropyBits >= 40) return "crackDays";
  if (entropyBits > 0) return "crackHours";
  return "crackInstant";
}

export default function PasswordStrengthChecker() {
  const t = useTranslations("toolUi");
  const tw = useTranslations("tools");
  const inputRef = useRef<HTMLInputElement | null>(null);
  const { options, update } = usePersistedOptions("tp-password-strength-options", DEFAULTS);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const result = useMemo(
    () => assessPassword(password, options.minLength),
    [password, options.minLength],
  );
  const ready = password.length > 0;
  const tone = BAND_TONES[result.band];

  const counts = useMemo(
    () => ({
      upper: (password.match(/[A-Z]/gu) ?? []).length,
      lower: (password.match(/[a-z]/gu) ?? []).length,
      digits: (password.match(/[0-9]/gu) ?? []).length,
      symbols: (password.match(/[^A-Za-z0-9]/gu) ?? []).length,
    }),
    [password],
  );

  /** The blueprint's five security rules, resolved from the shared assessment. */
  const rules = useMemo(
    () => [
      { key: "length" as const, passed: result.checks.length },
      { key: "lower" as const, passed: result.checks.lower && result.checks.upper },
      { key: "numbers" as const, passed: result.checks.numbers },
      { key: "symbols" as const, passed: result.checks.symbols },
      { key: "uncommon" as const, passed: result.checks.uncommon },
    ],
    [result],
  );

  const handleClear = () => {
    setPassword("");
    inputRef.current?.focus();
  };

  const handleSample = () => {
    setPassword(PASSWORD_SAMPLE);
    inputRef.current?.focus();
  };

  return (
    <ToolShell
      slug="password-strength-checker"
      title={tw("password-strength-checker.title")}
      icon="Shield"
      sampleLabel={tw("password-strength-checker.generateExample")}
      resetLabel={t("clear")}
      onSample={handleSample}
      onReset={handleClear}
      ribbonNote={tw("password-strength-checker.ribbonNote")}
      input={
        <ToolPane
          id="tp-password-input-title"
          title={tw("password-strength-checker.inputTitle")}
          hint={tw("password-strength-checker.inputHint")}
          className="col-span-2"
          footer={
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <label htmlFor="tp-password-min" className="text-xs font-medium text-[var(--muted)]">
                  {tw("password-strength-checker.minLengthLabel")}
                </label>
                <NumberStepper
                  id="tp-password-min"
                  value={String(options.minLength)}
                  onValueChange={(value) => {
                    if (!value.trim()) return;
                    const parsed = Number(value);
                    if (Number.isFinite(parsed)) update({ minLength: Math.min(32, Math.max(4, Math.round(parsed))) });
                  }}
                  min={4}
                  max={32}
                  ariaLabel={tw("password-strength-checker.minLengthLabel")}
                  increaseLabel={t("stepUp")}
                  decreaseLabel={t("stepDown")}
                />
              </div>
              <div className="tp-meta-pill">
                <span>{tw("password-strength-checker.scoreLabel")}</span>
                <strong dir="ltr">{ready ? `${result.score}/4` : "—"}</strong>
              </div>
            </div>
          }
        >
          <div className="tp-tool-group tp-tool-group--flush">
            <label htmlFor="tp-password-value" className="text-sm font-medium text-[var(--text)]">
              {tw("password-strength-checker.passwordLabel")}
            </label>
            <div className="relative">
              <input
                id="tp-password-value"
                ref={inputRef}
                type={showPassword ? "text" : "password"}
                className={`${selectClassName} pr-12`}
                dir="ltr"
                autoComplete="new-password"
                value={password}
                placeholder={tw("password-strength-checker.passwordPlaceholder")}
                onChange={(event) => setPassword(event.target.value)}
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="absolute right-1 top-1/2 -translate-y-1/2"
                aria-label={showPassword
                  ? tw("password-strength-checker.hideAction")
                  : tw("password-strength-checker.showAction")}
                onClick={() => setShowPassword((previous) => !previous)}
              >
                {showPassword ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
              </Button>
            </div>
            <p className="tp-tool-hint">{tw("password-strength-checker.passwordHint")}</p>
          </div>

          {ready ? (
            <div aria-live="polite" className="tp-tool-group tp-tool-group--flush">
              <div className="flex flex-wrap items-center gap-3">
                <div
                  className="tp-strength-meter min-w-[160px] flex-1"
                  role="progressbar"
                  aria-valuenow={result.score}
                  aria-valuemin={0}
                  aria-valuemax={4}
                  aria-label={tw("password-strength-checker.heroLabel")}
                >
                  {[1, 2, 3, 4].map((step) => (
                    <span
                      key={step}
                      style={{ backgroundColor: step <= result.score ? TONE_COLORS[tone] : "var(--border)" }}
                    />
                  ))}
                </div>
                <ToolBadge tone={tone}>{tw(BAND_LABEL_KEYS[result.band])}</ToolBadge>
              </div>

              <div className="tp-metric-cards">
                <div className="tp-metric-card">
                  <b>{tw("password-strength-checker.crackTimeLabel")}</b>
                  <span>{tw(`password-strength-checker.${crackKey(result.entropyBits)}`)}</span>
                </div>
                <div className="tp-metric-card">
                  <b>{tw("password-strength-checker.entropyLabel")}</b>
                  <span dir="ltr">{`${result.entropyBits} ${tw("hmac-generator.bits")}`}</span>
                </div>
                <div className="tp-metric-card">
                  <b>{tw("password-strength-checker.compositionLabel")}</b>
                  <span dir="ltr">
                    A-Z {counts.upper} · a-z {counts.lower} · 0-9 {counts.digits} · #$ {counts.symbols}
                  </span>
                </div>
              </div>

              <div className="tp-tool-group">
                <p className="tp-tool-group-title">{tw("password-strength-checker.rulesTitle")}</p>
                <div className="tp-rules-chips">
                  {rules.map((rule) => (
                    <span
                      key={rule.key}
                      className="tp-rule-chip"
                      data-pass={rule.passed ? "true" : "false"}
                    >
                      {rule.passed ? (
                        <Check className="h-3 w-3" aria-hidden="true" />
                      ) : (
                        <X className="h-3 w-3" aria-hidden="true" />
                      )}
                      {tw(CHECK_KEYS[rule.key])}
                    </span>
                  ))}
                </div>
              </div>

              {result.tips.length > 0 ? (
                <div className="tp-tool-group">
                  <p className="tp-tool-group-title">{tw("password-strength-checker.tipTitle")}</p>
                  <ul className="tp-tool-list">
                    {result.tips.map((tip: TipId) => (
                      <li key={tip}>{tw(TIP_KEYS[tip])}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          ) : (
            <div className="tp-tool-group tp-tool-group--flush" aria-live="polite">
              <ToolEmpty
                icon={<Shield aria-hidden="true" />}
                title={tw("password-strength-checker.emptyTitle")}
                hint={tw("password-strength-checker.emptyHint")}
              />
            </div>
          )}
        </ToolPane>
      }
      result={null}
    />
  );
}
