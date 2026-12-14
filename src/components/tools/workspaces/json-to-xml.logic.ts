"use client";

/**
 * Pure JSON -> XML conversion.
 *
 * Convention: a key that starts with "@" becomes an XML attribute and a key
 * called "#text" becomes the element text. Everything else becomes a child
 * element. Repeated keys inside one object are wrapped in an <item> element so
 * the result stays valid XML.
 */

export interface XmlOptions {
  /** The name of the root element. */
  rootTag: string;
  /** Pretty-print with line breaks and indentation. */
  pretty: boolean;
  /** Wrap character data in CDATA sections. */
  cdata: boolean;
  /** Indentation width used when pretty printing. */
  indent: number;
}

export interface XmlResult {
  xml: string;
  elementCount: number;
  error?: string;
}

const TAG_PATTERN = /^[A-Za-z_][A-Za-z0-9_.-]*$/u;

// The XML entity strings are built from character codes so the source file
// stays readable and no editor can rewrite them into a raw ampersand.
const AMP = String.fromCharCode(38);
const LT = String.fromCharCode(60);
const GT = String.fromCharCode(62);
const QUOT = String.fromCharCode(34);

const AMP_ENTITY = `${AMP}amp;`;
const LT_ENTITY = `${AMP}lt;`;
const GT_ENTITY = `${AMP}gt;`;
const QUOT_ENTITY = `${AMP}quot;`;

export function isValidTagName(name: string): boolean {
  return TAG_PATTERN.test(name);
}

function escapeText(value: string): string {
  return value
    .split(AMP).join(AMP_ENTITY)
    .split(LT).join(LT_ENTITY)
    .split(GT).join(GT_ENTITY);
}

function escapeAttribute(value: string): string {
  return escapeText(value).split(QUOT).join(QUOT_ENTITY);
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Serialises one node and pushes the XML fragment lines. */
function emitNode(
  name: string,
  value: unknown,
  options: XmlOptions,
  depth: number,
  lines: string[],
): void {
  const pad = options.pretty ? " ".repeat(depth * options.indent) : "";
  const safeName = isValidTagName(name) ? name : "item";

  if (value === null || value === undefined) {
    lines.push(`${pad}${LT}${safeName}/${GT}`);
    return;
  }

  if (Array.isArray(value)) {
    value.forEach((item) => emitNode(safeName, item, options, depth, lines));
    return;
  }

  if (isPlainObject(value)) {
    const attributes: string[] = [];
    const textParts: string[] = [];
    const children: [string, unknown][] = [];

    for (const [key, child] of Object.entries(value)) {
      if (key.startsWith("@")) {
        attributes.push(` ${key.slice(1)}="${escapeAttribute(String(child ?? ""))}"`);
        continue;
      }
      if (key === "#text") {
        textParts.push(String(child ?? ""));
        continue;
      }
      children.push([key, child]);
    }

    const attributeText = attributes.join("");
    const text = textParts.join("");

    if (children.length === 0) {
      if (text.length === 0) {
        lines.push(`${pad}${LT}${safeName}${attributeText}/${GT}`);
        return;
      }
      const body = options.cdata
        ? `<![CDATA[${text.split("]]>").join("]]]]><![CDATA[>")}]]>`
        : escapeText(text);
      lines.push(`${pad}${LT}${safeName}${attributeText}>${body}${LT}/${safeName}${GT}`);
      return;
    }

    lines.push(`${pad}${LT}${safeName}${attributeText}>`);
    if (text.length > 0) {
      const body = options.cdata
        ? `<![CDATA[${text.split("]]>").join("]]]]><![CDATA[>")}]]>`
        : escapeText(text);
      const textPad = options.pretty ? " ".repeat((depth + 1) * options.indent) : "";
      lines.push(`${textPad}${body}`);
    }
    children.forEach(([key, child]) => emitNode(key, child, options, depth + 1, lines));
    lines.push(`${pad}${LT}/${safeName}${GT}`);
    return;
  }

  if (typeof value === "boolean" || typeof value === "number") {
    lines.push(`${pad}${LT}${safeName}>${String(value)}${LT}/${safeName}${GT}`);
    return;
  }

  const text = String(value);
  const body = options.cdata
    ? `<![CDATA[${text.split("]]>").join("]]]]><![CDATA[>")}]]>`
    : escapeText(text);
  lines.push(`${pad}${LT}${safeName}>${body}${LT}/${safeName}${GT}`);
}

export function jsonToXml(value: unknown, options: XmlOptions): XmlResult {
  const root = isValidTagName(options.rootTag) ? options.rootTag : "root";
  const lines: string[] = [];

  if (isPlainObject(value) || Array.isArray(value)) {
    emitNode(root, value, options, 0, lines);
  } else {
    const text = value === null || value === undefined ? "" : String(value);
    const body = options.cdata
      ? `<![CDATA[${text.split("]]>").join("]]]]><![CDATA[>")}]]>`
      : escapeText(text);
    lines.push(`${LT}${root}>${body}${LT}/${root}${GT}`);
  }

  const header = options.pretty ? `<?xml version="1.0" encoding="UTF-8"?>\n` : "";
  const xml = options.pretty
    ? `${header}${lines.join("\n")}\n`
    : `${header}${lines.join("")}`;

  const elementCount = (xml.match(/<[A-Za-z_]/gu) ?? []).length;

  return { xml, elementCount };
}

export const JSON_SAMPLE = JSON.stringify(
  {
    "@id": 42,
    "@lang": "en",
    title: "Toolpika",
    active: true,
    author: { name: "Ada Lovelace", role: "Engineer" },
    tags: ["converter", "local"],
  },
  null,
  2,
);
