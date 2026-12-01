"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Check, Eye, EyeOff, RefreshCw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  CheckboxRow,
  CopyButton,
  SegmentedControl,
  Stat,
  ToolBadge,
  ToolField,
  ToolPane,
  ToolShell,
  selectClassName,
} from "@/components/tools/workspace-ui";
import {
  assessPassword,
  BAND_LABEL_KEYS,
  CHECK_KEYS,
  CHECK_ORDER,
} from "./password-strength-checker.logic";

/**
 * Character sets exclude look-alike characters (i, l, 1, L, o, 0, O) so a
 * generated password can be read aloud or typed from a screen without
 * guessing.
 */
const SETS = {
  lower: "abcdefghjkmnpqrstuvwxyz",
  upper: "ABCDEFGHJKLMNPQRSTUVWXYZ",
  numbers: "23456789",
  symbols: "!@#$%^&*()-_=+[]{};:,.?",
};

const WORDS = [
  "amber", "anchor", "atlas", "beacon", "brisk", "canyon", "cedar", "cloud",
  "coral", "crisp", "dawn", "delta", "ember", "fable", "forest", "glade",
  "harbor", "hazel", "island", "jade", "juniper", "lagoon", "lantern", "maple",
  "meadow", "mosaic", "north", "ocean", "olive", "orbit", "pebble", "prism",
  "quartz", "raven", "river", "sable", "shadow", "solar", "stone", "summit",
  "thistle", "velvet", "willow", "zephyr",
];

interface Options {
  length: number;
  lower: boolean;
  upper: boolean;
  numbers: boolean;
  symbols: boolean;
}

type Mode = "generate" | "check" | "passphrase";
type Separator = "-" | "." | "_";

const DEFAULT_OPTIONS: Options = {
  length: 20,
  lower: true,
  upper: true,
  numbers: true,
  symbols: true,
};

function randomInt(max: number) {
  const values = new Uint32Array(1);
  crypto.getRandomValues(values);
  return values[0] % max;
}

function pick(source: string) {
  return source[randomInt(source.length)];
}

function shuffle(value: string) {
  const characters = [...value];

  for (let index = characters.length - 1; index > 0; index -= 1) {
    const target = randomInt(index + 1);
    [characters[index], characters[target]] = [characters[target], characters[index]];
  }

  return characters.join("");
}

function buildPassword(options: Options) {
  const groups = [
    options.lower ? SETS.lower : "",
    options.upper ? SETS.upper : "",
    options.numbers ? SETS.numbers : "",
    options.symbols ? SETS.symbols : "",
  ].filter(Boolean);

  if (groups.length === 0) return "";

  const pool = groups.join("");
  const required = groups.map((group) => pick(group));
  const rest = Array.from(
    { length: Math.max(0, options.length - required.length) },
    () => pick(pool),
  );

  return shuffle([...required, ...rest].join(""));
}

function buildPassphrase(count: number, separator: Separator) {
  return Array.from({ length: count }, () => WORDS[randomInt(WORDS.length)]).join(separator);
}

function ColoredValue({ value }: { value: string }) {
  return (
    <>
      {[...value].map((character, index) => {
        const tone = /\d/u.test(character)
          ? "text-[var(--accent)]"
          : /[^A-Za-z0-9]/u.test(character)
            ? "text-[var(--warning)]"
            : "text-[var(--text)]";
        const ambiguous = /[O0l1I|]/u.test(character);
        return (
          <span
            key={`${character}-${index}`}
            className={`${tone}${ambiguous ? " underline decoration-dotted underline-offset-4" : ""}`}
          >
            {character}
          </span>
        );
      })}
    </>
  );
}

export default function PasswordGenerator() {
  const t = useTranslations("toolUi");
  const tw = useTranslations("tools");
  const [length, setLength] = useState(20);
  const [useUpper, setUseUpper] = useState(true);
  const [useLower, setUseLower] = useState(true);
  const [useNumbers, setUseNumbers] = useState(true);
  const [useSymbols, setUseSymbols] = useState(true);
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<Mode>("generate");
  const [checkInput, setCheckInput] = useState("");
  const [wordCount, setWordCount] = useState(4);
  const [separator, setSeparator] = useState<Separator>("-");
  const [showCheck, setShowCheck] = useState(false);

  const options: Options = {
    length,
    lower: useLower,
    upper: useUpper,
    numbers: useNumbers,
    symbols: useSymbols,
  };

  // Generate once after hydration: the server and client would otherwise
  // produce different random strings and break the markup match.
  useEffect(() => {
    const frame = requestAnimationFrame(() => setPassword(buildPassword(DEFAULT_OPTIONS)));

    return () => cancelAnimationFrame(frame);
  }, []);

  const variety =
    Number(useLower) + Number(useUpper) + Number(useNumbers) + Number(useSymbols);
  const noGroups = variety === 0;

  const assessed = mode === "check" ? checkInput : password;
  const assessment = useMemo(
    () => assessPassword(assessed, 12),
    [assessed],
  );

  const entropyBits =
    mode === "passphrase" ? wordCount * 11 : assessment.entropyBits;
  const strengthLabel =
    mode === "passphrase"
      ? entropyBits >= 44
        ? tw("password-strength-checker.bandStrong")
        : tw("password-strength-checker.bandGood")
      : tw(BAND_LABEL_KEYS[assessment.band]);

  const handleGenerate = () => {
    if (noGroups) return;
    setPassword(buildPassword(options));
  };

  const handleSample = () => {
    setLength(DEFAULT_OPTIONS.length);
    setUseLower(DEFAULT_OPTIONS.lower);
    setUseUpper(DEFAULT_OPTIONS.upper);
    setUseNumbers(DEFAULT_OPTIONS.numbers);
    setUseSymbols(DEFAULT_OPTIONS.symbols);
    setWordCount(4);
    setSeparator("-");
    setMode("generate");
    setPassword(buildPassword(DEFAULT_OPTIONS));
  };

  const handleReset = () => {
    setLength(DEFAULT_OPTIONS.length);
    setUseLower(DEFAULT_OPTIONS.lower);
    setUseUpper(DEFAULT_OPTIONS.upper);
    setUseNumbers(DEFAULT_OPTIONS.numbers);
    setUseSymbols(DEFAULT_OPTIONS.symbols);
    setWordCount(4);
    setSeparator("-");
    setMode("generate");
    setCheckInput("");
    setPassword("");
  };

  const handleModeChange = (next: Mode) => {
    setMode(next);
    if (next === "passphrase") setPassword(buildPassphrase(wordCount, separator));
  };

  const displayValue = mode === "passphrase" ? password : assessed;

  return (
    <ToolShell
      slug="password-generator"
      title={tw("password-generator.title")}
      icon="Shield"
      sampleLabel={tw("password-generator.trySample")}
      resetLabel={tw("password-generator.reset")}
      onSample={handleSample}
      onReset={handleReset}
      ribbonNote={tw("password-generator.ribbonNote")}
      input={
        <ToolPane
          id="password-generator-settings"
          title={tw("password-generator.modeLabel")}
        >
          <div className="tp-tool-group tp-tool-group--flush">
            <SegmentedControl<Mode>
              label={tw("password-generator.modeLabel")}
              value={mode}
              options={[
                { value: "generate", label: tw("password-generator.modeGenerate") },
                { value: "passphrase", label: tw("password-generator.modePassphrase") },
                { value: "check", label: tw("password-generator.modeCheck") },
              ]}
              onChange={handleModeChange}
            />
          </div>

          {mode === "check" ? (
            <div className="tp-tool-group">
              <label htmlFor="password-check-input" className="text-sm font-medium text-[var(--text)]">
                {tw("password-generator.checkLabel")}
              </label>
              <div className="relative">
                <input
                  id="password-check-input"
                  type={showCheck ? "text" : "password"}
                  className={`${selectClassName} pr-12`}
                  dir="ltr"
                  autoComplete="off"
                  value={checkInput}
                  placeholder={tw("password-generator.checkPlaceholder")}
                  onChange={(event) => setCheckInput(event.target.value)}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={showCheck ? tw("password-strength-checker.hideAction") : tw("password-strength-checker.showAction")}
                  onClick={() => setShowCheck((previous) => !previous)}
                  className="absolute right-1 top-1/2 -translate-y-1/2"
                >
                  {showCheck ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
                </Button>
              </div>
            </div>
          ) : mode === "passphrase" ? (
            <div className="tp-tool-group tp-tool-group--flush">
              <ToolField label={tw("password-generator.wordCountLabel")} htmlFor="password-word-count">
                <div className="relative">
                  <input
                    id="password-word-count"
                    type="number"
                    min={3}
                    max={10}
                    className={`${selectClassName} pr-16`}
                    value={wordCount}
                    onChange={(event) => {
                      const next = Math.min(10, Math.max(3, Number(event.target.value) || 3));
                      setWordCount(next);
                      setPassword(buildPassphrase(next, separator));
                    }}
                  />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[var(--muted)]">
                    words
                  </span>
                </div>
              </ToolField>
              <ToolField label={tw("password-generator.separatorLabel")}>
                <SegmentedControl<Separator>
                  label={tw("password-generator.separatorLabel")}
                  value={separator}
                  options={[
                    { value: "-", label: "Hyphen -" },
                    { value: ".", label: "Dot ." },
                    { value: "_", label: "Underscore _" },
                  ]}
                  onChange={(next) => {
                    setSeparator(next);
                    setPassword(buildPassphrase(wordCount, next));
                  }}
                />
              </ToolField>
            </div>
          ) : (
            <>
              <div className="tp-tool-group tp-tool-group--flush">
                <div className="tp-password-length">
                  <div className="tp-password-length-head">
                    <label htmlFor="password-length">{t("passwordLength")}</label>
                    <span className="tp-password-length-value">{length}</span>
                  </div>
                  <input
                    id="password-length"
                    type="range"
                    min={8}
                    max={64}
                    step={1}
                    value={length}
                    onChange={(event) => setLength(Number(event.target.value))}
                    className="tp-password-range"
                  />
                </div>
              </div>

              <div className="tp-tool-group">
                <p className="tp-tool-group-title" id="password-groups-title">
                  {t("includeUppercase")} / {t("includeNumbers")}
                </p>
                <div role="group" aria-labelledby="password-groups-title" className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <CheckboxRow id="password-upper" label={t("includeUppercase")} checked={useUpper} onChange={setUseUpper} />
                  <CheckboxRow id="password-lower" label={t("includeLowercase")} checked={useLower} onChange={setUseLower} />
                  <CheckboxRow id="password-numbers" label={t("includeNumbers")} checked={useNumbers} onChange={setUseNumbers} />
                  <CheckboxRow id="password-symbols" label={t("includeSymbols")} checked={useSymbols} onChange={setUseSymbols} />
                </div>
              </div>

              <div className="tp-tool-group tp-tool-group--flush">
                <Button type="button" onClick={handleGenerate} disabled={noGroups}>
                  <RefreshCw aria-hidden="true" />
                  {t("generate")}
                </Button>
                {noGroups ? (
                  <p role="alert" className="tp-workspace-error">
                    {t("error")}
                  </p>
                ) : null}
              </div>
            </>
          )}
        </ToolPane>
      }
      result={
        <ToolPane
          id="password-generator-result"
          title={t("result")}
          result
          actions={
            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="icon"
                variant="secondary"
                aria-label={t("copy")}
                onClick={() => {
                  if (mode === "passphrase") setPassword(buildPassphrase(wordCount, separator));
                  else setPassword(buildPassword(options));
                }}
              >
                <RefreshCw aria-hidden="true" />
              </Button>
              <CopyButton text={displayValue} label={t("copy")} copiedLabel={t("copied")} />
            </div>
          }
          footer={
            <div className="tp-meta-pill">
              <span>{t("characters")}</span>
              <strong dir="ltr">{displayValue.length}</strong>
              <span aria-hidden="true">•</span>
              <span>{tw("password-strength-checker.entropyLabel")}</span>
              <strong dir="ltr">{entropyBits}</strong>
            </div>
          }
        >
          <div aria-live="polite" className="tp-tool-group tp-tool-group--flush">
            {displayValue ? (
              <>
                <div className="tp-output-viewer" dir="ltr">
                  <code className="text-base font-medium tracking-wide">
                    <ColoredValue value={displayValue} />
                  </code>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <ToolBadge tone={strengthLabel === tw("password-strength-checker.bandStrong") ? "success" : "accent"}>
                    {strengthLabel} • {entropyBits}-bit entropy
                  </ToolBadge>
                  <ToolBadge tone="neutral">
                    <Check className="h-3 w-3" aria-hidden="true" />
                    {t("characters")}: {displayValue.length}
                  </ToolBadge>
                </div>
                <dl className="tp-tool-stats tp-tool-stats--inline">
                  <Stat label={t("passwordLength")} value={displayValue.length} />
                  <Stat label={tw("password-strength-checker.entropyLabel")} value={entropyBits} />
                  <Stat label={tw("password-strength-checker.scoreLabel")} value={`${assessment.score}/4`} />
                </dl>
                <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {CHECK_ORDER.map((key) => (
                    <li className="tp-check-row" key={key}>
                      {assessment.checks[key] ? (
                        <Check className="h-3.5 w-3.5 text-[var(--success)]" aria-hidden="true" />
                      ) : (
                        <X className="h-3.5 w-3.5 text-[var(--danger)]" aria-hidden="true" />
                      )}
                      <span className="tp-check-label">{tw(CHECK_KEYS[key])}</span>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="tp-tool-hint">{t("startTyping")}</p>
            )}
          </div>
        </ToolPane>
      }
    />
  );
}
