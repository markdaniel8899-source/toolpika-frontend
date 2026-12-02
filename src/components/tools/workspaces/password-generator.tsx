"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ToolBadge, ToolPane, ToolShell, selectClassName } from "@/components/tools/workspace-ui";

/**
 * Character sets exclude look-alike characters (i, l, 1, L, o, 0, O) unless
 * the ambiguity filter is off, so generated secrets stay easy to read aloud.
 */
const SETS = {
  lower: "abcdefghjkmnpqrstuvwxyz",
  upper: "ABCDEFGHJKLMNPQRSTUVWXYZ",
  numbers: "23456789",
  symbols: "!@#$%^&*()-_=+[]{};:,.?",
};
const AMBIGUOUS = /[O0l1I|]/gu;

const WORDS = [
  "amber", "anchor", "atlas", "beacon", "brisk", "canyon", "cedar", "cloud",
  "coral", "crisp", "dawn", "delta", "ember", "fable", "forest", "glade",
  "harbor", "hazel", "island", "jade", "juniper", "lagoon", "lantern", "maple",
  "meadow", "mosaic", "north", "ocean", "olive", "orbit", "pebble", "prism",
  "quartz", "raven", "river", "sable", "shadow", "solar", "stone", "summit",
  "thistle", "velvet", "willow", "zephyr",
];

type Mode = "random" | "passphrase";
type Separator = "-" | "." | "_";

interface Options {
  length: number;
  lower: boolean;
  upper: boolean;
  numbers: boolean;
  symbols: boolean;
  excludeAmbiguous: boolean;
}

const DEFAULT_OPTIONS: Options = {
  length: 20,
  lower: true,
  upper: true,
  numbers: true,
  symbols: true,
  excludeAmbiguous: false,
};

function randomInt(max: number) {
  const values = new Uint32Array(1);
  crypto.getRandomValues(values);
  return values[0] % max;
}

function buildPassword(options: Options) {
  let pool = "";
  if (options.upper) pool += SETS.upper;
  if (options.lower) pool += SETS.lower;
  if (options.numbers) pool += SETS.numbers;
  if (options.symbols) pool += SETS.symbols;
  if (options.excludeAmbiguous) pool = pool.replace(AMBIGUOUS, "");
  if (!pool) pool = SETS.lower;
  const characters = Array.from({ length: options.length }, () => pool[randomInt(pool.length)]);
  for (let index = characters.length - 1; index > 0; index -= 1) {
    const target = randomInt(index + 1);
    [characters[index], characters[target]] = [characters[target], characters[index]];
  }
  return characters.join("");
}

function buildPassphrase(count: number, separator: Separator) {
  return Array.from({ length: count }, () => WORDS[randomInt(WORDS.length)]).join(separator);
}

/** Letters, digits and symbols are colour-coded with production tokens. */
function ColoredValue({ value }: { value: string }) {
  return (
    <>
      {[...value].map((character, index) => {
        const tone = /\d/u.test(character)
          ? "text-[var(--accent)]"
          : /[^A-Za-z0-9]/u.test(character)
            ? "text-[var(--warning)]"
            : "text-[var(--text)]";
        return (
          <span
            key={`${character}-${index}`}
            className={`${tone}${AMBIGUOUS.test(character) ? " underline decoration-dotted underline-offset-4" : ""}`}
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
  const [mode, setMode] = useState<Mode>("random");
  const [options, setOptions] = useState<Options>(DEFAULT_OPTIONS);
  const [wordCount, setWordCount] = useState(4);
  const [separator, setSeparator] = useState<Separator>("-");
  const [value, setValue] = useState("");

  const generate = () => {
    setValue(mode === "passphrase" ? buildPassphrase(wordCount, separator) : buildPassword(options));
  };

  // Generate after hydration so SSR and client markup stay identical.
  useEffect(() => {
    const frame = requestAnimationFrame(() => setValue(buildPassword(DEFAULT_OPTIONS)));
    return () => cancelAnimationFrame(frame);
  }, []);

  const bits = useMemo(() => {
    if (!value) return 0;
    if (mode === "passphrase") return Math.round(wordCount * 11);
    let pool = 0;
    if (options.upper) pool += 26;
    if (options.lower) pool += 26;
    if (options.numbers) pool += 10;
    if (options.symbols) pool += 32;
    if (options.excludeAmbiguous) pool = Math.max(1, pool - 7);
    return Math.round(value.length * Math.log2(pool || 26));
  }, [value, mode, wordCount, options]);

  const tierKey = bits >= 100 ? "tierVeryStrong" : bits >= 70 ? "tierStrong" : bits >= 40 ? "tierFair" : "tierWeak";
  const meta = mode === "passphrase"
    ? `${wordCount} ${tw("password-generator.words")}`
    : `${options.length} ${t("characters")}`;

  const handleSample = () => {
    setMode("random");
    setOptions(DEFAULT_OPTIONS);
    setWordCount(4);
    setSeparator("-");
    setValue(buildPassword(DEFAULT_OPTIONS));
  };

  const handleReset = () => {
    setMode("random");
    setOptions(DEFAULT_OPTIONS);
    setWordCount(4);
    setSeparator("-");
    setValue("");
  };

  const toggle = (key: keyof Pick<Options, "upper" | "lower" | "numbers" | "symbols" | "excludeAmbiguous">) => {
    setOptions((previous) => ({ ...previous, [key]: !previous[key] }));
  };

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
        <ToolPane id="password-generator-workspace" title={tw("password-generator.title")}>
          <div className="tp-tool-segment" role="tablist" aria-label={tw("password-generator.modeLabel")}>
            {([
              { value: "random" as const, label: tw("password-generator.modeGenerate") },
              { value: "passphrase" as const, label: tw("password-generator.modePassphrase") },
            ]).map((item) => (
              <button
                key={item.value}
                type="button"
                role="tab"
                aria-selected={mode === item.value}
                onClick={() => {
                  setMode(item.value);
                  setValue(item.value === "passphrase" ? buildPassphrase(wordCount, separator) : buildPassword(options));
                }}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="tp-tool-group tp-tool-group--flush">
            <div className="tp-tool-pane-head">
              <span className="tp-tool-label">{tw("password-generator.generatedValue")}</span>
              <ToolBadge tone="accent">{`${tw(`password-generator.${tierKey}`)} • ${bits}-bit`}</ToolBadge>
            </div>
            <div className="tp-output-viewer tp-output-viewer--tinted" aria-live="polite">
              <code dir="ltr" className="text-base font-bold"><ColoredValue value={value} /></code>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" variant="secondary" size="icon" aria-label={t("generate")} onClick={generate}>
                <RefreshCw aria-hidden="true" />
              </Button>
              <Button type="button" onClick={() => void navigator.clipboard?.writeText(value)}>
                {tw("password-generator.copyPassword")}
              </Button>
              <ToolBadge tone="neutral">{meta}</ToolBadge>
            </div>
          </div>

          <p className="tp-tool-label" style={{ marginTop: 18 }}>{tw("password-generator.controls")}</p>

          {mode === "random" ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="tp-tool-group tp-tool-group--flush">
                <label className="tp-tool-label" htmlFor="password-length">{t("passwordLength")}</label>
                <div className="relative">
                  <input
                    id="password-length"
                    type="number"
                    min={4}
                    max={64}
                    value={options.length}
                    className={`${selectClassName} pr-16`}
                    onChange={(event) => {
                      const length = Math.min(64, Math.max(4, Number(event.target.value) || 4));
                      setOptions((previous) => ({ ...previous, length }));
                    }}
                  />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[var(--muted)]">chars</span>
                </div>
                <input
                  type="range"
                  min={4}
                  max={64}
                  value={options.length}
                  aria-label={t("passwordLength")}
                  onChange={(event) => setOptions((previous) => ({ ...previous, length: Number(event.target.value) }))}
                  className="w-full accent-[var(--accent-fill)]"
                />
              </div>
              <div className="tp-tool-group tp-tool-group--flush">
                <span className="tp-tool-label">{tw("password-generator.charSets")}</span>
                <div className="tp-image-pills">
                  {([
                    { key: "upper" as const, label: t("includeUppercase") },
                    { key: "lower" as const, label: t("includeLowercase") },
                    { key: "numbers" as const, label: t("includeNumbers") },
                    { key: "symbols" as const, label: t("includeSymbols") },
                    { key: "excludeAmbiguous" as const, label: tw("password-generator.excludeAmbiguous") },
                  ]).map((item) => (
                    <button key={item.key} type="button" className="tp-image-pill" aria-pressed={options[item.key]} onClick={() => toggle(item.key)}>
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="tp-tool-group tp-tool-group--flush">
                <label className="tp-tool-label" htmlFor="password-words">{tw("password-generator.wordCountLabel")}</label>
                <div className="relative">
                  <input
                    id="password-words"
                    type="number"
                    min={3}
                    max={10}
                    value={wordCount}
                    className={`${selectClassName} pr-16`}
                    onChange={(event) => {
                      const count = Math.min(10, Math.max(3, Number(event.target.value) || 3));
                      setWordCount(count);
                      setValue(buildPassphrase(count, separator));
                    }}
                  />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[var(--muted)]">words</span>
                </div>
              </div>
              <div className="tp-tool-group tp-tool-group--flush">
                <span className="tp-tool-label">{tw("password-generator.separatorLabel")}</span>
                <div className="tp-image-pills">
                  {([
                    { value: "-" as const, label: tw("password-generator.sepHyphen") },
                    { value: "." as const, label: tw("password-generator.sepDot") },
                    { value: "_" as const, label: tw("password-generator.sepUnderscore") },
                  ]).map((item) => (
                    <button
                      key={item.value}
                      type="button"
                      className="tp-image-pill"
                      aria-pressed={separator === item.value}
                      onClick={() => { setSeparator(item.value); setValue(buildPassphrase(wordCount, item.value)); }}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          <p className="tp-tool-hint">{tw("password-generator.note")}</p>
        </ToolPane>
      }
      result={null}
    />
  );
}
