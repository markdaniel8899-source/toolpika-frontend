/**
 * WCAG 2.1 contrast maths and a small source scanner for common HTML
 * accessibility mistakes. Everything here is synchronous and DOM free.
 */

export interface ContrastPair {
  hex: string;
  rgb: [number, number, number];
}

export interface PairVerdict {
  ratio: number;
  aaNormal: boolean;
  aaLarge: boolean;
  aaaNormal: boolean;
  aaaLarge: boolean;
}

export type A11yIssueKind = "alt" | "label" | "tabindex";

export interface A11yIssue {
  line: number;
  kind: A11yIssueKind;
  message: string;
  element: string;
}

const NAMED_COLORS: Record<string, string> = {
  black: "#000000",
  white: "#ffffff",
  red: "#ff0000",
  green: "#008000",
  lime: "#00ff00",
  blue: "#0000ff",
  yellow: "#ffff00",
  orange: "#ffa500",
  purple: "#800080",
  fuchsia: "#ff00ff",
  magenta: "#ff00ff",
  cyan: "#00ffff",
  aqua: "#00ffff",
  teal: "#008080",
  navy: "#000080",
  gray: "#808080",
  grey: "#808080",
  silver: "#c0c0c0",
  maroon: "#800000",
  olive: "#808000",
};

function clampByte(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(255, Math.round(value)));
}

function toHex(rgb: [number, number, number]): string {
  return `#${rgb.map((part) => clampByte(part).toString(16).padStart(2, "0")).join("")}`;
}

export function parseColor(input: string): ContrastPair | null {
  const value = input.trim().toLowerCase();
  if (!value) return null;

  const named = NAMED_COLORS[value];
  if (named) return { hex: named, rgb: hexToRgb(named) as [number, number, number] };

  if (/^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/iu.test(value)) {
    let hex = value.slice(1);
    if (hex.length === 3) hex = hex.split("").map((part) => part + part).join("");
    const rgb: [number, number, number] = [
      Number.parseInt(hex.slice(0, 2), 16),
      Number.parseInt(hex.slice(2, 4), 16),
      Number.parseInt(hex.slice(4, 6), 16),
    ];
    return { hex: `#${hex.slice(0, 6)}`, rgb };
  }

  const rgbMatch = /^rgba?\(([^)]+)\)$/iu.exec(value);
  if (rgbMatch) {
    const parts = rgbMatch[1].split(",").map((part) => Number.parseFloat(part.trim()));
    if (parts.length < 3 || parts.slice(0, 3).some((part) => !Number.isFinite(part))) return null;
    const rgb: [number, number, number] = [clampByte(parts[0]), clampByte(parts[1]), clampByte(parts[2])];
    return { hex: toHex(rgb), rgb };
  }

  return null;
}

function hexToRgb(hex: string): [number, number, number] | null {
  const value = hex.replace("#", "");
  return [
    Number.parseInt(value.slice(0, 2), 16),
    Number.parseInt(value.slice(2, 4), 16),
    Number.parseInt(value.slice(4, 6), 16),
  ];
}

function channel(value: number): number {
  const scaled = value / 255;
  return scaled <= 0.03928 ? scaled / 12.92 : ((scaled + 0.055) / 1.055) ** 2.4;
}

export function relativeLuminance(rgb: [number, number, number]): number {
  return 0.2126 * channel(rgb[0]) + 0.7152 * channel(rgb[1]) + 0.0722 * channel(rgb[2]);
}

export function contrastRatio(foreground: ContrastPair, background: ContrastPair): number {
  const first = relativeLuminance(foreground.rgb);
  const second = relativeLuminance(background.rgb);
  const lighter = Math.max(first, second);
  const darker = Math.min(first, second);
  return (lighter + 0.05) / (darker + 0.05);
}

export function pairVerdict(ratio: number): PairVerdict {
  return {
    ratio,
    aaNormal: ratio >= 4.5,
    aaLarge: ratio >= 3,
    aaaNormal: ratio >= 7,
    aaaLarge: ratio >= 4.5,
  };
}

export const SAMPLE_FOREGROUND = "#4a5568";
export const SAMPLE_BACKGROUND = "#f7fafc";

export const SAMPLE_HTML = `<h1>Team page</h1>
<img src="logo.png">
<form>
  <label for="email">Email</label>
  <input id="email" type="email">
  <input type="text" placeholder="Search people">
  <a href="#main" tabindex="1">Skip to content</a>
  <button type="button" tabindex="3">Second action</button>
  <textarea rows="3"></textarea>
</form>`;

const CONTROL_TAGS = new Set(["input", "select", "textarea"]);
const IGNORED_INPUT_TYPES = new Set(["hidden", "submit", "reset", "button", "image"]);

function attributeValue(attributes: string, name: string): string | null {
  const match = new RegExp(`\\b${name}\\s*=\\s*(["'])(.*?)\\1`, "iu").exec(attributes);
  if (match) return match[2];
  const bare = new RegExp(`\\b${name}\\s*=\\s*([^\\s>]+)`, "iu").exec(attributes);
  return bare ? bare[1] : null;
}

function lineOf(source: string, index: number): number {
  let line = 1;
  for (let cursor = 0; cursor < index; cursor += 1) {
    if (source[cursor] === "\n") line += 1;
  }
  return line;
}

export function scanHtml(html: string): A11yIssue[] {
  if (!html.trim()) return [];
  const issues: A11yIssue[] = [];
  const labelIds = new Set<string>();
  for (const match of html.matchAll(/<label\b[^>]*\bfor\s*=\s*(["'])(.*?)\1[^>]*>/giu)) {
    if (match[2]) labelIds.add(match[2]);
  }

  const wrappedLines = new Set<number>();
  for (const match of html.matchAll(/<label\b[^>]*>([\s\S]*?)<\/label>/giu)) {
    const start = lineOf(html, match.index ?? 0);
    const end = lineOf(html, (match.index ?? 0) + match[0].length);
    for (let line = start; line <= end; line += 1) wrappedLines.add(line);
  }

  const tabindexCounts = new Map<number, number>();
  const tabindexLines = new Map<number, number>();

  for (const match of html.matchAll(/<([a-z][a-z0-9-]*)\b([^>]*)>/giu)) {
    const tag = match[1].toLowerCase();
    const attributes = match[2] ?? "";
    const line = lineOf(html, match.index ?? 0);
    const id = attributeValue(attributes, "id");
    const descriptor = `<${tag}${id ? ` id="${id}"` : ""}>`;

    if (tag === "img" && attributeValue(attributes, "alt") === null) {
      issues.push({ line, kind: "alt", message: "Image has no alt attribute.", element: descriptor });
    }

    if (CONTROL_TAGS.has(tag)) {
      const type = (attributeValue(attributes, "type") ?? "text").toLowerCase();
      if (!IGNORED_INPUT_TYPES.has(type)) {
        const labelled = attributeValue(attributes, "aria-label") !== null ||
          attributeValue(attributes, "aria-labelledby") !== null ||
          (id !== null && labelIds.has(id)) ||
          wrappedLines.has(line);
        if (!labelled) {
          issues.push({ line, kind: "label", message: "Form control has no accessible label.", element: descriptor });
        }
      }
    }

    const tabindex = attributeValue(attributes, "tabindex");
    if (tabindex !== null && /^-?\d+$/u.test(tabindex.trim())) {
      const value = Number.parseInt(tabindex.trim(), 10);
      if (value > 0) {
        tabindexCounts.set(value, (tabindexCounts.get(value) ?? 0) + 1);
        if (!tabindexLines.has(value)) tabindexLines.set(value, line);
      }
    }
  }

  for (const [value, count] of tabindexCounts) {
    const line = tabindexLines.get(value) ?? 1;
    if (count > 1) {
      issues.push({
        line,
        kind: "tabindex",
        message: `Tabindex ${value} is used ${count} times, which makes focus order ambiguous.`,
        element: "tabindex",
      });
    } else {
      issues.push({
        line,
        kind: "tabindex",
        message: `Positive tabindex ${value} overrides the natural focus order.`,
        element: "tabindex",
      });
    }
  }

  issues.sort((left, right) => left.line - right.line);
  return issues;
}

export function formatContrastReport(
  foreground: ContrastPair,
  background: ContrastPair,
  verdict: PairVerdict,
  issues: A11yIssue[],
): string {
  const lines = [
    "WCAG contrast and HTML accessibility report",
    `Foreground: ${foreground.hex}`,
    `Background: ${background.hex}`,
    `Contrast ratio: ${verdict.ratio.toFixed(2)}:1`,
    `AA normal text: ${verdict.aaNormal ? "pass" : "fail"} (4.5:1)`,
    `AA large text: ${verdict.aaLarge ? "pass" : "fail"} (3:1)`,
    `AAA normal text: ${verdict.aaaNormal ? "pass" : "fail"} (7:1)`,
    `AAA large text: ${verdict.aaaLarge ? "pass" : "fail"} (4.5:1)`,
    "",
    `HTML issues found: ${issues.length}`,
  ];
  if (issues.length === 0) {
    lines.push("No issues found.");
  } else {
    for (const issue of issues) {
      lines.push(`Line ${issue.line} [${issue.kind}] ${issue.message} ${issue.element}`);
    }
  }
  return lines.join("\n");
}
