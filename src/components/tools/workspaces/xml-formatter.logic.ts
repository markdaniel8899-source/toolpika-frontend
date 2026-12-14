/**
 * Pure XML helpers built on the browser DOMParser.
 *
 * DOMParser gives a real XML parser with a real error position, so the
 * validator reports the exact line and column of a broken document instead of
 * a generic failure message.
 */

export interface XmlIssue {
  message: string;
  line: number;
  column: number;
}

export interface XmlValidation {
  valid: boolean;
  issues: XmlIssue[];
}

export interface XmlFormatResult {
  xml: string;
  error?: string;
  elementCount: number;
  attributeCount: number;
}

export interface XPathResult {
  ok: boolean;
  count: number;
  values: string[];
  error?: string;
}

const AMP = String.fromCharCode(38);
const LT = String.fromCharCode(60);
const GT = String.fromCharCode(62);
const QUOT = String.fromCharCode(34);

const AMP_ENTITY = `${AMP}amp;`;
const LT_ENTITY = `${AMP}lt;`;
const GT_ENTITY = `${AMP}gt;`;
const QUOT_ENTITY = `${AMP}quot;`;

function escapeAttribute(value: string): string {
  return value
    .split(AMP).join(AMP_ENTITY)
    .split(LT).join(LT_ENTITY)
    .split(GT).join(GT_ENTITY)
    .split(QUOT).join(QUOT_ENTITY);
}

/** Parses XML and reports the parser message when the document is invalid. */
export function parseXml(source: string): { doc: XMLDocument | null; error?: string } {
  if (typeof DOMParser === "undefined") {
    return { doc: null, error: "XML parsing needs a browser environment." };
  }
  const parser = new DOMParser();
  const doc = parser.parseFromString(source, "application/xml");
  const failure = doc.querySelector("parsererror");
  if (failure) {
    return { doc: null, error: failure.textContent?.trim() || "The XML document is not valid." };
  }
  return { doc };
}

/** Extracts a line and column from a parser error message when present. */
function positionFromMessage(message: string, source: string): { line: number; column: number } {
  const lineMatch = /line\s+(\d+)/iu.exec(message);
  const columnMatch = /column\s+(\d+)/iu.exec(message);
  if (lineMatch && columnMatch) {
    return { line: Number(lineMatch[1]), column: Number(columnMatch[1]) };
  }

  // Fall back to the first offset-looking number in the message.
  const offsetMatch = /at\s+character\s+(\d+)/iu.exec(message);
  if (offsetMatch) {
    const offset = Math.min(Number(offsetMatch[1]), source.length);
    const before = source.slice(0, offset);
    const line = before.split(/\r?\n/).length;
    const column = offset - before.lastIndexOf("\n");
    return { line, column };
  }
  return { line: 1, column: 1 };
}

/** Validates an XML document and reports the first error with its position. */
export function validateXml(source: string): XmlValidation {
  const trimmed = source.trim();
  if (trimmed.length === 0) {
    return { valid: false, issues: [{ message: "Paste an XML document to validate it.", line: 1, column: 1 }] };
  }

  const { doc, error } = parseXml(source);
  if (!doc || error) {
    const position = positionFromMessage(error ?? "The XML document is not valid.", source);
    return {
      valid: false,
      issues: [{ message: error ?? "The XML document is not valid.", ...position }],
    };
  }
  return { valid: true, issues: [] };
}

function indentLines(lines: string[], depth: number, pad: string): string[] {
  return lines.map((line) => `${pad.repeat(depth)}${line}`);
}

/** Serialises one node into indented XML lines. */
function serializeNode(node: Node, depth: number, pad: string): string[] {
  if (node.nodeType === Node.TEXT_NODE) {
    const text = (node.textContent ?? "").trim();
    return text.length > 0 ? indentLines([text], depth, pad) : [];
  }

  if (node.nodeType === Node.CDATA_SECTION_NODE) {
    return indentLines([`<![CDATA[${node.textContent ?? ""}]]>`], depth, pad);
  }

  if (node.nodeType === Node.COMMENT_NODE) {
    return indentLines([`<!--${node.textContent ?? ""}-->`], depth, pad);
  }

  if (node.nodeType === Node.PROCESSING_INSTRUCTION_NODE) {
    return indentLines([`<${node.nodeName} ${node.nodeValue}>`], depth, pad);
  }

  if (node.nodeType !== Node.ELEMENT_NODE) return [];

  const element = node as Element;
  const attributes: string[] = [];
  for (let index = 0; index < element.attributes.length; index += 1) {
    const attribute = element.attributes[index];
    attributes.push(`${attribute.name}="${escapeAttribute(attribute.value)}"`);
  }
  const open = `${LT}${element.nodeName}${attributes.length > 0 ? ` ${attributes.join(" ")}` : ""}`;
  const close = `${LT}/${element.nodeName}${GT}`;

  const childNodes = Array.from(element.childNodes).filter(
    (child) => !(child.nodeType === Node.TEXT_NODE && (child.textContent ?? "").trim().length === 0),
  );

  if (childNodes.length === 0) {
    return indentLines([`${open}/${GT}`], depth, pad);
  }

  const onlyText =
    childNodes.length === 1 && childNodes[0].nodeType === Node.TEXT_NODE;

  if (onlyText) {
    const text = (childNodes[0].textContent ?? "").trim();
    return indentLines([`${open}>${text}${close}`], depth, pad);
  }

  const lines: string[] = [`${open}`];
  childNodes.forEach((child) => {
    lines.push(...serializeNode(child, depth + 1, pad));
  });
  lines.push(`${close}`);
  return lines;
}

/** Formats an XML document with the requested indentation width. */
export function formatXml(source: string, indentSize: number): XmlFormatResult {
  const { doc, error } = parseXml(source);
  if (!doc || error) {
    return { xml: "", error: error ?? "The XML document is not valid.", elementCount: 0, attributeCount: 0 };
  }

  const pad = " ".repeat(Math.max(1, indentSize));
  const root = doc.documentElement;
  const lines: string[] = [];
  lines.push(`<?xml version="1.0" encoding="UTF-8"?>`);
  lines.push(...serializeNode(root, 0, pad));

  const elementCount = doc.getElementsByTagName("*").length + 1;
  const attributeCount = doc.getElementsByTagName("*").length
    ? Array.from(doc.getElementsByTagName("*")).reduce(
        (total, element) => total + element.attributes.length,
        0,
      )
    : 0;

  return { xml: lines.join("\n"), elementCount, attributeCount };
}

/** Runs an XPath expression against a parsed document. */
export function testXPath(doc: XMLDocument, expression: string): XPathResult {
  const trimmed = expression.trim();
  if (trimmed.length === 0) {
    return { ok: false, count: 0, values: [], error: "Enter an XPath expression to test." };
  }
  try {
    const result = doc.evaluate(trimmed, doc, null, 7, null);
    const values: string[] = [];
    let node = result.iterateNext();
    while (node) {
      values.push(
        node.nodeType === Node.ELEMENT_NODE
          ? (node as Element).outerHTML
          : (node.textContent ?? ""),
      );
      node = result.iterateNext();
    }
    return { ok: true, count: values.length, values };
  } catch (error) {
    return {
      ok: false,
      count: 0,
      values: [],
      error: error instanceof Error ? error.message : "That XPath expression is not valid.",
    };
  }
}

export const XML_SAMPLE = `<?xml version="1.0" encoding="UTF-8"?>
<catalog>
  <book id="bk101">
    <author>Gambardella, Matthew</author>
    <title>XML Developer's Guide</title>
    <price>44.99</price>
  </book>
  <book id="bk102">
    <author>Ralls, Kim</author>
    <title>Midnight Rain</title>
    <price>5.95</price>
  </book>
</catalog>`;
