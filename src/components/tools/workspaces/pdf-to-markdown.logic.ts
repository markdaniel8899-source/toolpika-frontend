/**
 * Turns the text items of a PDF page into Markdown or HTML.
 *
 * A PDF has no headings, no lists and no paragraphs. It only has text runs
 * with a position and a font size. This module reads those numbers and makes
 * a sensible guess, which is what every PDF to Markdown converter has to do.
 */

/** One text run taken from a PDF page. */
export interface TextItem {
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
  fontSize: number;
  bold: boolean;
  /** True when the item ended a line in the source document. */
  hasEOL: boolean;
}

export type BlockType = "heading" | "paragraph" | "list" | "code";

export interface Block {
  type: BlockType;
  /** Heading level from 1 to 6. Zero for every other block type. */
  level: number;
  text: string;
}

const LIST_PATTERN = /^\s*(?:[-*+•]|\d+[.)])\s+/u;
const MONO_PATTERN = /^\s*[|`]/u;

// The HTML entity strings are built from character codes so the source file
// stays readable and no editor can rewrite them into a raw ampersand.
const AMP = String.fromCharCode(38);
const LT = String.fromCharCode(60);
const GT = String.fromCharCode(62);

const AMP_ENTITY = `${AMP}amp;`;
const LT_ENTITY = `${AMP}lt;`;
const GT_ENTITY = `${AMP}gt;`;

/**
 * Works out which font size is the body text.
 *
 * The most common size on the page is the body, and everything else is
 * measured against it.
 */
export function bodyFontSize(items: TextItem[]): number {
  const sizes = items
    .map((item) => item.fontSize)
    .filter((size) => size > 0)
    .sort((a, b) => a - b);
  if (sizes.length === 0) return 12;
  const middle = Math.floor(sizes.length / 2);
  return sizes[middle] || sizes[0];
}

/**
 * Turns a font size into a heading level.
 *
 * A run that is clearly bigger than the body text becomes a heading. The
 * number of levels is capped at six, and a run that is only a little bigger
 * stays a paragraph.
 */
export function estimateHeadingLevel(fontSize: number, body: number): number {
  if (body <= 0) return 0;
  const ratio = fontSize / body;
  if (ratio >= 2.2) return 1;
  if (ratio >= 1.75) return 2;
  if (ratio >= 1.45) return 3;
  if (ratio >= 1.25) return 4;
  if (ratio >= 1.12) return 5;
  return 0;
}

/** Groups the raw text runs into blocks. */
export function buildBlocks(items: TextItem[]): Block[] {
  const body = bodyFontSize(items);
  const blocks: Block[] = [];

  let paragraph: string[] = [];

  const flush = () => {
    const text = paragraph.join(" ").replace(/\s+/gu, " ").trim();
    paragraph = [];
    if (text.length > 0) blocks.push({ type: "paragraph", level: 0, text });
  };

  for (const item of items) {
    const text = item.text.replace(/\s+/gu, " ").trim();
    if (text.length === 0) {
      flush();
      continue;
    }

    const level = estimateHeadingLevel(item.fontSize, body);

    if (level > 0) {
      flush();
      blocks.push({ type: "heading", level, text });
      continue;
    }

    if (LIST_PATTERN.test(text)) {
      flush();
      blocks.push({ type: "list", level: 0, text });
      continue;
    }

    if (MONO_PATTERN.test(text)) {
      flush();
      blocks.push({ type: "code", level: 0, text });
      continue;
    }

    paragraph.push(text);
    if (item.hasEOL) flush();
  }

  flush();
  return blocks;
}

/** Escapes the characters that would otherwise break Markdown. */
export function escapeMarkdown(text: string): string {
  return text.replace(/([\\`*_[\]])/gu, "\\$1");
}

/** Renders the blocks as Markdown. */
export function blocksToMarkdown(blocks: Block[]): string {
  const lines: string[] = [];
  let inCode = false;

  for (const block of blocks) {
    if (block.type === "code") {
      if (!inCode) {
        lines.push("```");
        inCode = true;
      }
      lines.push(block.text);
      continue;
    }
    if (inCode) {
      lines.push("```");
      inCode = false;
    }
    if (block.type === "heading") {
      lines.push(`${"#".repeat(Math.min(6, Math.max(1, block.level)))} ${block.text}`);
      continue;
    }
    if (block.type === "list") {
      lines.push(`- ${block.text.replace(LIST_PATTERN, "")}`);
      continue;
    }
    lines.push(block.text);
  }

  if (inCode) lines.push("```");
  return lines.join("\n\n");
}

/** Escapes the characters that would otherwise break HTML. */
export function escapeHtml(text: string): string {
  return text
    .split(AMP).join(AMP_ENTITY)
    .split(LT).join(LT_ENTITY)
    .split(GT).join(GT_ENTITY);
}

/** Renders the blocks as HTML. */
export function blocksToHtml(blocks: Block[]): string {
  const parts: string[] = [];
  let inCode = false;

  for (const block of blocks) {
    if (block.type === "code") {
      if (!inCode) {
        parts.push("<pre><code>");
        inCode = true;
      }
      parts.push(escapeHtml(block.text));
      continue;
    }
    if (inCode) {
      parts.push("</code></pre>");
      inCode = false;
    }
    if (block.type === "heading") {
      const level = Math.min(6, Math.max(1, block.level));
      parts.push(`<h${level}>${escapeHtml(block.text)}</h${level}>`);
      continue;
    }
    if (block.type === "list") {
      parts.push(`<ul><li>${escapeHtml(block.text.replace(LIST_PATTERN, ""))}</li></ul>`);
      continue;
    }
    parts.push(`<p>${escapeHtml(block.text)}</p>`);
  }

  if (inCode) parts.push("</code></pre>");
  return parts.join("\n");
}

/** Counts the words in a block list, for the summary line. */
export function countWords(blocks: Block[]): number {
  return blocks.reduce((total, block) => {
    // The list marker is not a word, so it is stripped before counting.
    const text = block.type === "list" ? block.text.replace(LIST_PATTERN, "") : block.text;
    const words = text.split(/\s+/u).filter(Boolean).length;
    return total + words;
  }, 0);
}
