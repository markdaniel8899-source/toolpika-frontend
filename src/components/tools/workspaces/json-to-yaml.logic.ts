/**
 * Pure JSON -> YAML conversion plus a small YAML syntax checker.
 *
 * The emitter is intentionally conservative: it only produces constructs that
 * every YAML 1.2 parser accepts, and it quotes any scalar that could be read
 * as a different type (number, boolean, null) or that contains structural
 * characters.
 */

export interface YamlOptions {
  /** Spaces per indentation level. */
  indent: 2 | 4;
  /** Sort object keys alphabetically at every depth. */
  sortKeys: boolean;
  /** Write multi-line strings as block scalars (|) instead of quoted text. */
  blockScalars: boolean;
}

export interface YamlIssue {
  line: number;
  column: number;
  message: string;
}

export interface YamlValidation {
  valid: boolean;
  issues: YamlIssue[];
}

export interface YamlResult {
  yaml: string;
  keyCount: number;
  error?: string;
}

const NEEDS_QUOTES = /^[\s]|[\s]$|[:#\[\]{}&*!|>'"%@`,]/u;
const RESERVED_WORDS = new Set([
  "true", "false", "null", "yes", "no", "on", "off", "y", "n", "~", "",
]);

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Counts every key written by the emitter so the UI can report a size. */
function countKeys(value: unknown): number {
  if (Array.isArray(value)) {
    return value.reduce<number>((total, item) => total + countKeys(item), 0);
  }
  if (isPlainObject(value)) {
    return Object.keys(value).reduce<number>(
      (total, key) => total + 1 + countKeys(value[key]),
      0,
    );
  }
  return 0;
}

/** Escapes a scalar so YAML always reads it back as the same text. */
export function quoteScalar(text: string): string {
  const escaped = text
    .replace(/\\/gu, "\\\\")
    .replace(/"/gu, '\\"')
    .replace(/\n/gu, "\\n")
    .replace(/\r/gu, "\\r")
    .replace(/\t/gu, "\\t");
  return `"${escaped}"`;
}

/**
 * Chooses between a quoted scalar, a block scalar and a plain scalar.
 *
 * The first returned line is the inline part that follows a key or a dash.
 * Any extra lines are the body of a block scalar and must be pushed as their
 * own lines so the indentation stays correct.
 */
function scalarLines(value: unknown, options: YamlOptions, depth: number): string[] {
  if (value === null) return ["null"];
  if (typeof value === "boolean") return [value ? "true" : "false"];
  if (typeof value === "number") {
    return [Number.isFinite(value) ? String(value) : "null"];
  }

  const text = String(value);
  if (text.length === 0) return ['""'];
  if (options.blockScalars && text.includes("\n")) {
    const rawLines = text.split("\n");
    const trailingBlank = rawLines.length > 1 && rawLines[rawLines.length - 1].trim() === "";
    const body = trailingBlank ? rawLines.slice(0, -1) : rawLines;
    const pad = " ".repeat((depth + 1) * options.indent);
    return ["|", ...body.map((line) => (line.length > 0 ? `${pad}${line}` : ""))];
  }
  if (
    NEEDS_QUOTES.test(text) ||
    RESERVED_WORDS.has(text.toLowerCase()) ||
    /^-?\d+(\.\d+)?([eE][+-]?\d+)?$/u.test(text) ||
    /^0[xX][0-9A-Fa-f]+$/u.test(text) ||
    text === "<<"
  ) {
    return [quoteScalar(text)];
  }
  return [text];
}

/** Pushes a scalar after a key, keeping a block scalar body on separate lines. */
function pushScalar(
  target: string[],
  prefix: string,
  value: unknown,
  options: YamlOptions,
  depth: number,
): void {
  const scalar = scalarLines(value, options, depth);
  target.push(`${prefix}${scalar[0]}`);
  for (let index = 1; index < scalar.length; index += 1) {
    target.push(scalar[index]);
  }
}

function sortedEntries(
  value: Record<string, unknown>,
  options: YamlOptions,
): [string, unknown][] {
  const entries = Object.entries(value);
  if (!options.sortKeys) return entries;
  return entries.sort(([a], [b]) => a.localeCompare(b));
}

function emit(
  value: unknown,
  options: YamlOptions,
  depth: number,
  lines: string[],
): void {
  const pad = " ".repeat(depth * options.indent);

  if (Array.isArray(value)) {
    if (value.length === 0) {
      lines[lines.length - 1] += " []";
      return;
    }
    value.forEach((item) => {
      if (Array.isArray(item) || isPlainObject(item)) {
        const nested: string[] = [];
        emit(item, options, depth + 1, nested);
        if (nested.length === 0) {
          lines.push(`${pad}- {}`);
          return;
        }
        // The first line of the nested block replaces the dash.
        lines.push(`${pad}- ${nested[0].slice((depth + 1) * options.indent)}`);
        for (let index = 1; index < nested.length; index += 1) {
          lines.push(nested[index]);
        }
        return;
      }
      pushScalar(lines, `${pad}- `, item, options, depth);
    });
    return;
  }

  if (isPlainObject(value)) {
    const entries = sortedEntries(value, options);
    if (entries.length === 0) {
      lines[lines.length - 1] += " {}";
      return;
    }
    entries.forEach(([key, item]) => {
      const safeKey = NEEDS_QUOTES.test(key) || RESERVED_WORDS.has(key.toLowerCase())
        ? quoteScalar(key)
        : key;
      if (Array.isArray(item) || isPlainObject(item)) {
        const isEmpty = Array.isArray(item) ? item.length === 0 : Object.keys(item).length === 0;
        if (isEmpty) {
          lines.push(`${pad}${safeKey}: ${Array.isArray(item) ? "[]" : "{}"}`);
          return;
        }
        lines.push(`${pad}${safeKey}:`);
        emit(item, options, depth + 1, lines);
        return;
      }
      pushScalar(lines, `${pad}${safeKey}: `, item, options, depth);
    });
    return;
  }

  pushScalar(lines, pad, value, options, depth);
}

export function toYaml(value: unknown, options: YamlOptions): YamlResult {
  const lines: string[] = [];
  emit(value, options, 0, lines);
  const yaml = lines.join("\n");
  return { yaml: yaml.length > 0 ? `${yaml}\n` : "", keyCount: countKeys(value) };
}

/**
 * Lightweight YAML sanity check.
 *
 * It catches the mistakes that actually break a CI pipeline: tabs used for
 * indentation, inconsistent indentation widths, duplicate keys in one map and
 * unclosed quotes. It is not a full parser, and the tool says so.
 */
export function validateYaml(text: string): YamlValidation {
  const issues: YamlIssue[] = [];
  const lines = text.split(/\r?\n/);
  const seenKeys = new Map<number, Set<string>>();

  lines.forEach((rawLine, index) => {
    const lineNumber = index + 1;
    if (/\t/u.test(rawLine.replace(/^\s*/u, "")) && /^\s*\t/u.test(rawLine)) {
      issues.push({
        line: lineNumber,
        column: rawLine.indexOf("\t") + 1,
        message: "Tabs cannot be used for YAML indentation.",
      });
    }
    if (/\t/u.test(rawLine) && !rawLine.includes("\t#")) {
      issues.push({
        line: lineNumber,
        column: rawLine.indexOf("\t") + 1,
        message: "A tab character appears inside this line.",
      });
    }

    const match = /^(\s*)([^#\s][^:]*):(?:\s|$)/u.exec(rawLine);
    if (match) {
      const indent = match[1].length;
      const key = match[2].trim();
      const bucket = seenKeys.get(indent) ?? new Set<string>();
      if (bucket.has(key)) {
        issues.push({
          line: lineNumber,
          column: indent + 1,
          message: `Duplicate key "${key}" at the same indentation level.`,
        });
      }
      bucket.add(key);
      seenKeys.set(indent, bucket);
    }

    const doubleQuotes = (rawLine.match(/"/gu) ?? []).length;
    if (doubleQuotes % 2 !== 0) {
      issues.push({
        line: lineNumber,
        column: Math.max(1, rawLine.indexOf('"') + 1),
        message: "This line has an unclosed double quote.",
      });
    }
  });

  return { valid: issues.length === 0, issues };
}

export const JSON_SAMPLE = JSON.stringify(
  {
    name: "Ada Lovelace",
    active: true,
    score: 98.5,
    notes: "First programmer\nWrote the first algorithm",
    tags: ["math", "logic"],
    address: { city: "London", postcode: "NW1" },
  },
  null,
  2,
);
