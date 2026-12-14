/**
 * Pure text <-> code-point conversions.
 *
 * The tool shows the same string four ways at once (UTF-8 hex bytes, decimal
 * code points, binary bytes and \\uXXXX escapes) and can decode any of those
 * four forms back into text.
 */

export interface CodePointRow {
  char: string;
  decimal: number;
  hex: string;
  binary: string;
}

export interface EncodingSet {
  hex: string;
  decimal: string;
  binary: string;
  unicode: string;
  rows: CodePointRow[];
  byteLength: number;
  charLength: number;
}

export interface DecodeResult {
  text: string;
  error?: string;
}

const HEX_BYTE = /^[0-9A-Fa-f]{2}$/u;

function toHexByte(value: number): string {
  return value.toString(16).toUpperCase().padStart(2, "0");
}

function toBinaryByte(value: number): string {
  return value.toString(2).padStart(8, "0");
}

/** Converts a string into every supported representation at once. */
export function textToEncodings(text: string): EncodingSet {
  const encoder = new TextEncoder();
  const bytes = encoder.encode(text);
  const rows: CodePointRow[] = [];

  for (const character of Array.from(text)) {
    const codePoint = character.codePointAt(0) ?? 0;
    rows.push({
      char: character,
      decimal: codePoint,
      hex: `U+${codePoint.toString(16).toUpperCase().padStart(4, "0")}`,
      binary: toBinaryByte(codePoint & 0xff),
    });
  }

  return {
    hex: Array.from(bytes, toHexByte).join(" "),
    decimal: Array.from(text, (character) => character.codePointAt(0) ?? 0).join(" "),
    binary: Array.from(bytes, toBinaryByte).join(" "),
    unicode: Array.from(text, (character) => {
      const codePoint = character.codePointAt(0) ?? 0;
      return codePoint > 0xffff
        ? `\\u{${codePoint.toString(16).toUpperCase()}}`
        : `\\u${codePoint.toString(16).toUpperCase().padStart(4, "0")}`;
    }).join(" "),
    rows,
    byteLength: bytes.length,
    charLength: Array.from(text).length,
  };
}

/** Splits a hex string into clean byte tokens. */
export function parseHexBytes(input: string): number[] {
  const cleaned = input.replace(/0x/giu, "").replace(/[\s,:-]+/gu, " ");
  const tokens = cleaned.split(" ").filter((token) => token.length > 0);
  const bytes: number[] = [];
  for (const token of tokens) {
    if (!HEX_BYTE.test(token)) {
      throw new Error(`"${token}" is not a two-digit hex byte.`);
    }
    bytes.push(Number.parseInt(token, 16));
  }
  return bytes;
}

/** Decodes hex bytes back into text. */
export function decodeHex(input: string): DecodeResult {
  try {
    const bytes = parseHexBytes(input);
    if (bytes.length === 0) return { text: "" };
    return { text: new TextDecoder("utf-8", { fatal: false }).decode(new Uint8Array(bytes)) };
  } catch (error) {
    return { text: "", error: error instanceof Error ? error.message : "Invalid hex input." };
  }
}

/** Decodes decimal code points back into text. */
export function decodeDecimal(input: string): DecodeResult {
  const tokens = input.split(/[\s,]+/u).filter((token) => token.length > 0);
  try {
    const points = tokens.map((token) => {
      if (!/^\d+$/u.test(token)) throw new Error(`"${token}" is not a decimal code point.`);
      const value = Number(token);
      if (value > 0x10ffff) throw new Error(`Code point ${value} is outside the Unicode range.`);
      return value;
    });
    return { text: points.map((point) => String.fromCodePoint(point)).join("") };
  } catch (error) {
    return { text: "", error: error instanceof Error ? error.message : "Invalid decimal input." };
  }
}

/** Decodes a binary byte string back into text. */
export function decodeBinary(input: string): DecodeResult {
  const tokens = input.split(/[\s,]+/u).filter((token) => token.length > 0);
  try {
    const bytes = tokens.map((token) => {
      if (!/^[01]{1,8}$/u.test(token)) throw new Error(`"${token}" is not a binary byte.`);
      return Number.parseInt(token, 2);
    });
    return { text: new TextDecoder("utf-8", { fatal: false }).decode(new Uint8Array(bytes)) };
  } catch (error) {
    return { text: "", error: error instanceof Error ? error.message : "Invalid binary input." };
  }
}

/** Decodes \\uXXXX and \\u{XXXXX} escapes back into text. */
export function decodeUnicodeEscapes(input: string): DecodeResult {
  const pattern = /\\u\{([0-9A-Fa-f]{1,6})\}|\\u([0-9A-Fa-f]{4})|\\x([0-9A-Fa-f]{2})/gu;
  let result = "";
  let lastIndex = 0;
  let previousWasEscape = false;
  let match = pattern.exec(input);

  while (match) {
    const gap = input.slice(lastIndex, match.index);
    // Escapes may be written one per line or separated by spaces. That
    // separator is formatting, not text, so it is dropped.
    if (!(previousWasEscape && gap.trim().length === 0)) {
      result += gap;
    }
    const raw = match[1] ?? match[2] ?? match[3] ?? "0";
    const codePoint = Number.parseInt(raw, 16);
    if (codePoint > 0x10ffff) {
      return { text: "", error: `Code point ${raw} is outside the Unicode range.` };
    }
    result += String.fromCodePoint(codePoint);
    lastIndex = match.index + match[0].length;
    previousWasEscape = true;
    match = pattern.exec(input);
  }

  result += input.slice(lastIndex);
  return { text: result };
}

export const TEXT_SAMPLE = "Hi 👋";
