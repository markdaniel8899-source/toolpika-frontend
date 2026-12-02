"use client";

import { useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ToolBadge, ToolPane, ToolShell, selectClassName } from "@/components/tools/workspace-ui";
import {
  assessPassword,
  CHECK_KEYS,
  DEFAULT_MIN_LENGTH,
  PASSWORD_SAMPLE,
  type PasswordAssessment,
} from "./password-strength-checker.logic";

function crackKey(bits: number): string {
  if (bits >= 100) return "crackCenturies";
  if (bits >= 80) return "crackYears";
  if (bits >= 60) return "crackMonths";
  if (bits >= 40) return "crackDays";
  if (bits > 0) return "crackHours";
  return "crackInstant";
}

function tierKey(bits: number): string {
  if (bits >= 100) return "tierVeryStrong";
  if (bits >= 70) return "tierStrong";
  if (bits >= 40) return "tierFair";
  return "tierWeak";
}

function meterTone(bits: number): "neutral" | "danger" | "warning" | "accent" {
  if (bits >= 100) return "accent";
  if (bits >= 70) return "accent";
  if (bits >= 40) return "warning";
  return "danger";
}

export default function PasswordStrengthChecker() {
  const tw = useTranslations("tools");
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const result: PasswordAssessment = useMemo(
    () => assessPassword(password, DEFAULT_MIN_LENGTH),
    [password],
  );

  const counts = useMemo(() => ({
    upper: (password.match(/[A-Z]/gu) ?? []).length,
    lower: (password.match(/[a-z]/gu) ?? []).length,
    digits: (password.match(/\d/gu) ?? []).length,
    symbols: (password.match(/[^A-Za-z0-9]/gu) ?? []).length,
  }), [password]);

  const rules = useMemo(() => [
    { key: "length" as const, passed: result.checks.length },
    { key: "lower" as const, passed: result.checks.lower && result.checks.upper },
    { key: "numbers" as const, passed: result.checks.numbers },
    { key: "symbols" as const, passed: result.checks.symbols },
    { key: "uncommon" as const, passed: result.checks.uncommon },
  ], [result]);

  const handleSample = () => {
    setPassword(PASSWORD_SAMPLE);
    inputRef.current?.focus();
  };

  const handleReset = () => {
    setPassword("");
    inputRef.current?.focus();
  };

  return (
    <ToolShell
      slug="password-strength-checker"
      title={tw("password-strength-checker.title")}
      icon="Shield"
      sampleLabel={tw("password-strength-checker.trySample")}
      resetLabel={tw("password-strength-checker.reset")}
      onSample={handleSample}
      onReset={handleReset}
      ribbonNote={tw("password-strength-checker.ribbonNote")}
      bodyClassName="tp-tool-body--full"
      input={
        <ToolPane id="strength-workspace-title" title={tw("password-strength-checker.passwordToTest")}>
          <div className="relative">
            <input
              id="str-input"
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
              aria-label={showPassword ? tw("password-strength-checker.hideAction") : tw("password-strength-checker.showAction")}
              onClick={() => setShowPassword((previous) => !previous)}
            >
              {showPassword ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
            </Button>
          </div>

          <Button type="button" variant="secondary" onClick={handleSample} style={{ marginTop: 10 }}>
            {tw("password-strength-checker.testStrongExample")}
          </Button>

          <p className="tp-tool-label" style={{ marginTop: 18 }}>{tw("password-strength-checker.strengthLabel")}</p>
          <div
            className="tp-strength-meter"
            role="progressbar"
            aria-valuenow={result.score}
            aria-valuemin={0}
            aria-valuemax={4}
            aria-label={tw("password-strength-checker.strengthLabel")}
          >
            {[1, 2, 3, 4].map((step) => (
              <span key={step} data-on={step <= result.score ? "true" : "false"} data-tone={meterTone(result.entropyBits)} />
            ))}
          </div>
          <ToolBadge tone={password ? meterTone(result.entropyBits) : "neutral"}>
            {password ? tw(`password-strength-checker.${tierKey(result.entropyBits)}`) : tw("password-strength-checker.tierWeak")}
          </ToolBadge>

          <p className="tp-tool-label" style={{ marginTop: 18 }}>{tw("password-strength-checker.crackComposition")}</p>
          <div className="tp-metric-cards">
            <div className="tp-metric-card">
              <b>{tw("password-strength-checker.crackTimeLabel")}</b>
              <span>{tw(`password-strength-checker.${crackKey(result.entropyBits)}`)}</span>
            </div>
            <div className="tp-metric-card">
              <b>{tw("password-strength-checker.entropyLabel")}</b>
              <span dir="ltr">{`${result.entropyBits} bits`}</span>
            </div>
            <div className="tp-metric-card">
              <b>{tw("password-strength-checker.compositionLabel")}</b>
              <span dir="ltr">A-Z {counts.upper} · a-z {counts.lower} · 0-9 {counts.digits} · #$ {counts.symbols}</span>
            </div>
          </div>

          <p className="tp-tool-label" style={{ marginTop: 18 }}>{tw("password-strength-checker.rulesTitle")}</p>
          <div className="tp-rules-chips">
            {rules.map((rule) => (
              <span key={rule.key} className="tp-rule-chip" data-pass={rule.passed ? "true" : "false"}>
                {rule.passed ? "✓" : "○"} {tw(CHECK_KEYS[rule.key])}
              </span>
            ))}
          </div>
        </ToolPane>
      }
      result={null}
    />
  );
}
