/**
 * A text length counter that speaks in bytes, code units and graphemes.
 *
 * The three numbers matter for different reasons. A database column and an
 * HTTP header are measured in bytes, JavaScript string length is measured in
 * UTF-16 code units, and a person reading the text thinks in graphemes, where
 * one emoji is one character rather than a pair of surrogate halves.
 */

/* -------------------------------------------------------------------------- */
/* Counting                                                                    */
/* -------------------------------------------------------------------------- */

/**
 * Counts the UTF-8 bytes a string would take on the wire.
 *
 * A code point below 0x80 takes one byte, one below 0x800 takes two, and
 * anything above that takes three or four.
 */
export function utf8ByteLength(text: string): number {
  let bytes = 0;
  for (const char of text) {
    const code = char.codePointAt(0) ?? 0;
    if (code < 0x80) bytes += 1;
    else if (code < 0x800) bytes += 2;
    else if (code < 0x10000) bytes += 3;
    else bytes += 4;
  }
  return bytes;
}

/** Counts the UTF-16 code units in a string, which is the JavaScript length. */
export function utf16Length(text: string): number {
  return text.length;
}

/**
 * Counts the graphemes in a string.
 *
 * A grapheme is one visible character. It can be a base letter, a letter with
 * a combining accent, a flag made of two regional indicators, or an emoji
 * followed by a variation selector and a skin tone modifier.
 */
export function graphemeLength(text: string): number {
  return [...new Intl.Segmenter("en", { granularity: "grapheme" }).segment(text)].length;
}

/** Counts the characters a reader would call whitespace. */
export function whitespaceCount(text: string): number {
  const matches = text.match(/\s/gu);
  return matches?.length ?? 0;
}

/** Counts the words in a string. */
export function wordCount(text: string): number {
  const matches = text.match(/[\p{L}\p{N}]+(?:['\u2019-][\p{L}\p{N}]+)*/gu);
  return matches?.length ?? 0;
}

/** Counts the sentences in a string. */
export function sentenceCount(text: string): number {
  const matches = text.match(/[^.!?\u2026]+[.!?\u2026]+/gu);
  return matches?.length ?? 0;
}

/* -------------------------------------------------------------------------- */
/* Limits                                                                      */
/* -------------------------------------------------------------------------- */

export interface LengthLimit {
  id: string;
  label: string;
  /** The limit the platform enforces. */
  max: number;
  /** The unit the limit is measured in. */
  unit: "characters" | "bytes";
  /** The note shown under the bar. */
  note: string;
}

export const LENGTH_LIMITS: readonly LengthLimit[] = [
  {
    id: "meta-title",
    label: "SEO meta title",
    max: 60,
    unit: "characters",
    note: "Google usually truncates a title around 60 characters.",
  },
  {
    id: "meta-description",
    label: "SEO meta description",
    max: 160,
    unit: "characters",
    note: "Most search engines cut the description around 160 characters.",
  },
  {
    id: "sms",
    label: "SMS message",
    max: 160,
    unit: "characters",
    note: "A plain SMS fits 160 characters before it is split into segments.",
  },
  {
    id: "x-post",
    label: "X post",
    max: 280,
    unit: "characters",
    note: "An X post holds 280 characters, and every link costs 23.",
  },
  {
    id: "url",
    label: "URL",
    max: 2048,
    unit: "characters",
    note: "Most web servers and browsers stop around 2048 characters.",
  },
  {
    id: "tweet-weight",
    label: "X post weighted length",
    max: 280,
    unit: "bytes",
    note: "Characters outside Latin-1 count as two bytes against the limit.",
  },
];

/** Finds the limit a piece of text is closest to filling. */
export function closestLimit(text: string, limits: readonly LengthLimit[] = LENGTH_LIMITS): LengthLimit | null {
  if (!text) return null;
  let best: LengthLimit | null = null;
  let bestRatio = -1;
  for (const limit of limits) {
    const value = limit.unit === "bytes" ? utf8ByteLength(text) : graphemeLength(text);
    const ratio = value / limit.max;
    if (ratio <= 1 && ratio > bestRatio) {
      best = limit;
      bestRatio = ratio;
    }
  }
  return best;
}

/* -------------------------------------------------------------------------- */
/* The report                                                                  */
/* -------------------------------------------------------------------------- */

export interface LengthReport {
  /** The number of UTF-8 bytes. */
  bytes: number;
  /** The number of UTF-16 code units. */
  codeUnits: number;
  /** The number of visible characters. */
  graphemes: number;
  /** The number of words. */
  words: number;
  /** The number of sentences. */
  sentences: number;
  /** The number of whitespace characters. */
  whitespace: number;
  /** The number of lines. */
  lines: number;
  /** The number of characters in the longest line. */
  longestLine: number;
}

export interface LimitStatus {
  limit: LengthLimit;
  /** The measured value against this limit. */
  value: number;
  /** How much of the limit is used, as a fraction. */
  ratio: number;
  /** True when the text is over the limit. */
  over: boolean;
  /** True when the text is within the last ten per cent. */
  near: boolean;
  /** The number of characters left, which goes negative when over. */
  remaining: number;
}

/**
 * Measures a piece of text and checks it against every known limit.
 */
export function measureText(text: string, limits: readonly LengthLimit[] = LENGTH_LIMITS): LengthReport {
  const lines = text.split("\n");
  return {
    bytes: utf8ByteLength(text),
    codeUnits: utf16Length(text),
    graphemes: graphemeLength(text),
    words: wordCount(text),
    sentences: sentenceCount(text),
    whitespace: whitespaceCount(text),
    lines: lines.length,
    longestLine: lines.reduce((longest, line) => Math.max(longest, graphemeLength(line)), 0),
  };
}

/**
 * Checks a piece of text against a set of limits.
 */
export function checkLimits(
  text: string,
  limits: readonly LengthLimit[] = LENGTH_LIMITS,
): LimitStatus[] {
  return limits.map((limit) => {
    const value = limit.unit === "bytes" ? utf8ByteLength(text) : graphemeLength(text);
    const ratio = limit.max > 0 ? value / limit.max : 0;
    return {
      limit,
      value,
      ratio,
      over: value > limit.max,
      near: value <= limit.max && ratio >= 0.9,
      remaining: limit.max - value,
    };
  });
}

/**
 * The weighted length an X post uses.
 *
 * Every character outside Latin-1 counts as two, and a link counts as a fixed
 * 23 characters no matter how long it is.
 */
export function xPostWeight(text: string, linkLength = 0): number {
  let weight = 0;
  for (const char of text) {
    const code = char.codePointAt(0) ?? 0;
    weight += code <= 0xff ? 1 : 2;
  }
  if (linkLength > 0) {
    // The link in the text is replaced by the fixed weight.
    weight -= Math.min(linkLength * 2, 23);
    weight += 23;
  }
  return weight;
}

/** The sample text used by the Try sample button. */
export const LENGTH_SAMPLE =
  "A concise page title fits in about sixty characters. Longer titles get cut off in the search results, so keep the important words near the front and leave the rest out.";
