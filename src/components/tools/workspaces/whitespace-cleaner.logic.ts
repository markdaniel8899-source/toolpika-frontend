/**
 * A whitespace and hidden character cleaner.
 *
 * Copied text rarely arrives in the shape you want. A space copied from a web
 * page can be a non breaking space that will not wrap, a zero width space can
 * sit invisibly inside a word, and a paragraph can arrive with forty blank
 * lines in the middle of it.
 */

/** The invisible characters this tool knows about. */
export interface HiddenCharacter {
  /** The character itself. */
  char: string;
  /** The code point in hexadecimal. */
  code: string;
  /** A readable name. */
  name: string;
  /** What the character does. */
  note: string;
}

export const HIDDEN_CHARACTERS: readonly HiddenCharacter[] = [
  { char: "\u200b", code: "U+200B", name: "Zero width space", note: "Invisible, and it stops a word from being searched for." },
  { char: "\u200c", code: "U+200C", name: "Zero width non joiner", note: "Invisible, used to break a ligature in some scripts." },
  { char: "\u200d", code: "U+200D", name: "Zero width joiner", note: "Invisible, used to join emoji or Indic characters." },
  { char: "\u2060", code: "U+2060", name: "Word joiner", note: "Invisible, tells the line breaker not to break a line." },
  { char: "\ufeff", code: "U+FEFF", name: "Byte order mark", note: "Invisible, and a classic source of stray characters." },
  { char: "\u00ad", code: "U+00AD", name: "Soft hyphen", note: "Invisible unless the line breaks at that exact point." },
  { char: "\u034f", code: "U+034F", name: "Combining grapheme joiner", note: "Invisible, used to hide a difference between two words." },
  { char: "\u00a0", code: "U+00A0", name: "No break space", note: "Looks like a space but never wraps, so it pushes text off the line." },
  { char: "\u2007", code: "U+2007", name: "Figure space", note: "A space the width of a digit." },
  { char: "\u202f", code: "U+202F", name: "Narrow no break space", note: "Looks like a space but never wraps." },
];

export interface CleanerOptions {
  /** Remove the zero width and byte order mark characters. */
  removeInvisible: boolean;
  /** Turn every kind of space into a plain space. */
  normaliseSpaces: boolean;
  /** Turn curly quotes into straight quotes. */
  normaliseQuotes: boolean;
  /** Turn ellipses and dashes into plain characters. */
  normalisePunctuation: boolean;
  /** Remove the spaces at the end of every line. */
  trimLineEnds: boolean;
  /** Collapse runs of blank lines into a single blank line. */
  collapseBlankLines: boolean;
  /** Turn tabs into spaces. */
  tabsToSpaces: boolean;
  /** Remove the space at the start and end of every line. */
  trimLineStarts: boolean;
}

export const DEFAULT_OPTIONS: CleanerOptions = {
  removeInvisible: true,
  normaliseSpaces: true,
  normaliseQuotes: true,
  normalisePunctuation: false,
  trimLineEnds: true,
  collapseBlankLines: true,
  tabsToSpaces: false,
  trimLineStarts: false,
};

export interface CharacterHit {
  code: string;
  name: string;
  note: string;
  count: number;
}

export interface CleanResult {
  text: string;
  /** How many characters were removed in total. */
  removed: number;
  /** The invisible characters that were found. */
  hits: CharacterHit[];
  /** How many trailing spaces were removed. */
  trailingSpacesRemoved: number;
  /** How many blank lines were collapsed away. */
  blankLinesRemoved: number;
  /** How many tabs were turned into spaces. */
  tabsConverted: number;
}

const QUOTE_MAP: Record<string, string> = {
  "\u2018": "'",
  "\u2019": "'",
  "\u201a": "'",
  "\u201b": "'",
  "\u201c": '"',
  "\u201d": '"',
  "\u201e": '"',
  "\u2032": "'",
  "\u2033": '"',
};

const PUNCTUATION_MAP: Record<string, string> = {
  "\u2026": "...",
  "\u2013": "-",
  "\u2014": "-",
  "\u2212": "-",
  "\u00a0": " ",
};

/** Counts the invisible characters in a piece of text. */
export function findHiddenCharacters(text: string): CharacterHit[] {
  const hits: CharacterHit[] = [];
  for (const entry of HIDDEN_CHARACTERS) {
    let count = 0;
    for (const char of text) {
      if (char === entry.char) count += 1;
    }
    if (count > 0) {
      hits.push({ code: entry.code, name: entry.name, note: entry.note, count });
    }
  }
  return hits;
}

/**
 * Cleans a piece of text and reports what changed.
 */
export function cleanText(text: string, options: CleanerOptions = DEFAULT_OPTIONS): CleanResult {
  const original = text;
  let output = text;

  if (options.removeInvisible) {
    for (const entry of HIDDEN_CHARACTERS) {
      if (entry.code === "U+00A0" || entry.code === "U+2007" || entry.code === "U+202F") continue;
      output = output.split(entry.char).join("");
    }
  }

  if (options.normaliseSpaces) {
    output = output.split("\u00a0").join(" ");
    output = output.split("\u2007").join(" ");
    output = output.split("\u202f").join(" ");
  }

  if (options.normaliseQuotes) {
    for (const [from, to] of Object.entries(QUOTE_MAP)) {
      output = output.split(from).join(to);
    }
  }

  if (options.normalisePunctuation) {
    for (const [from, to] of Object.entries(PUNCTUATION_MAP)) {
      output = output.split(from).join(to);
    }
  }

  let tabsConverted = 0;
  if (options.tabsToSpaces) {
    const matches = output.match(/\t/gu);
    tabsConverted = matches?.length ?? 0;
    output = output.split("\t").join("  ");
  }

  let trailingSpacesRemoved = 0;
  if (options.trimLineEnds || options.trimLineStarts) {
    output = output
      .split("\n")
      .map((line) => {
        let next = line;
        if (options.trimLineEnds) {
          const trimmed = next.replace(/[ ]+$/u, "");
          trailingSpacesRemoved += next.length - trimmed.length;
          next = trimmed;
        }
        if (options.trimLineStarts) {
          next = next.replace(/^[ ]+/u, "");
        }
        return next;
      })
      .join("\n");
  }

  let blankLinesRemoved = 0;
  if (options.collapseBlankLines) {
    output = output.replace(/(?:[ \t]*\n){3,}/gu, "\n\n");
    blankLinesRemoved = (original.match(/\n{3,}/gu) ?? []).length;
  }

  const removed = Math.max(0, original.length - output.length);

  return {
    text: output,
    removed,
    hits: findHiddenCharacters(original),
    trailingSpacesRemoved,
    blankLinesRemoved,
    tabsConverted,
  };
}

/**
 * Marks the invisible characters so they can be seen.
 *
 * The invisible characters are wrapped in brackets and the rest of the text is
 * left alone, which makes the position obvious without changing the meaning.
 */
export function highlightHidden(text: string): string {
  let output = text;
  for (const entry of HIDDEN_CHARACTERS) {
    const marker = `[${entry.code}]`;
    output = output.split(entry.char).join(marker);
  }
  return output;
}

/** The sample text used by the Try sample button. */
export const WHITESPACE_SAMPLE = `The quick brown fox jumps over the lazy dog. \n\n\u200bThis line starts with a zero width space, and this one has a trailing space.   \n\n\n\nThe word "quotes" uses curly quotes, and the gap before this sentence is a no break space. \nTabs\tare\tkept\tunless\tyou\task.`;
