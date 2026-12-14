/**
 * Pure HTML minifier.
 *
 * The source is split into protected regions (script, style, pre, code and
 * textarea) and ordinary markup. Protected regions keep their content intact
 * so code samples and preformatted text survive minification, while ordinary
 * markup loses comments and redundant whitespace.
 */

export interface HtmlMinifyOptions {
  /** Remove HTML comments. */
  removeComments: boolean;
  /** Collapse runs of whitespace between tags and text. */
  collapseWhitespace: boolean;
  /** Minify the contents of style blocks and style attributes. */
  minifyCss: boolean;
  /** Minify the contents of script blocks. */
  minifyJs: boolean;
}

export interface HtmlMinifyResult {
  html: string;
  originalBytes: number;
  minifiedBytes: number;
  savedBytes: number;
  savedPercent: number;
}

const PROTECTED_TAGS = new Set(["pre", "code", "textarea", "script", "style"]);

interface Segment {
  kind: "markup" | "protected" | "comment";
  value: string;
  tag?: string;
}

const TAG_OPEN = /^<([a-zA-Z][a-zA-Z0-9-]*)/u;

/** Splits the document into markup, comments and protected regions. */
export function splitHtml(source: string): Segment[] {
  const segments: Segment[] = [];
  let index = 0;
  let markupStart = 0;

  const pushMarkup = (end: number) => {
    if (end > markupStart) {
      segments.push({ kind: "markup", value: source.slice(markupStart, end) });
    }
  };

  while (index < source.length) {
    const next = source.indexOf("<", index);
    if (next === -1) break;

    const rest = source.slice(next);

    if (rest.startsWith("<!--")) {
      const end = source.indexOf("-->", next);
      const stop = end === -1 ? source.length : end + 3;
      pushMarkup(next);
      segments.push({ kind: "comment", value: source.slice(next, stop) });
      markupStart = stop;
      index = stop;
      continue;
    }

    const openMatch = TAG_OPEN.exec(rest);
    if (!openMatch) {
      index = next + 1;
      continue;
    }

    const tagName = openMatch[1].toLowerCase();
    if (!PROTECTED_TAGS.has(tagName)) {
      index = next + 1;
      continue;
    }

    // Find the matching closing tag, ignoring nested opening tags of the same name.
    const closingPattern = new RegExp(`<(/?)${tagName}\\b[^>]*>`, "giu");
    closingPattern.lastIndex = next;
    let depth = 0;
    let closeEnd = -1;
    let match = closingPattern.exec(source);
    while (match) {
      if (match[1] === "/") {
        depth -= 1;
        if (depth === 0) {
          closeEnd = match.index + match[0].length;
          break;
        }
      } else {
        depth += 1;
      }
      match = closingPattern.exec(source);
    }

    const stop = closeEnd === -1 ? source.length : closeEnd;
    pushMarkup(next);
    segments.push({
      kind: "protected",
      value: source.slice(next, stop),
      tag: tagName,
    });
    markupStart = stop;
    index = stop;
  }

  pushMarkup(source.length);
  return segments;
}

/** Collapses CSS whitespace and drops the last semicolon in a block. */
export function minifyCss(css: string): string {
  return css
    .replace(/\/\*[\s\S]*?\*\//gu, "")
    .replace(/\s+/gu, " ")
    .replace(/\s*([{}:;,])\s*/gu, "$1")
    .replace(/;\}/gu, "}")
    .trim();
}

/** Removes comments and collapses whitespace in a script body. */
export function minifyJs(js: string): string {
  return js
    .replace(/\/\*[\s\S]*?\*\//gu, "")
    .replace(/(^|[^:"'`\\])\/\/[^\n]*/gu, "$1")
    .replace(/\s+/gu, " ")
    .replace(/\s*([{};(),])\s*/gu, "$1")
    .trim();
}

/** Removes redundant whitespace inside a single tag. */
function minifyTag(tag: string): string {
  return tag
    .replace(/\s+/gu, " ")
    .replace(/\s+(\/?)>/gu, "$1>")
    .replace(/"\s+/gu, '"')
    .replace(/\s+"/gu, '"');
}

/**
 * Collapses whitespace between markup while keeping one space between words.
 *
 * The state is shared between calls so that a whitespace run that ends one
 * segment and a tag that starts the next one are still treated as one run.
 */
function createMarkupCollapser(): (markup: string) => string {
  /** The last non-whitespace character that was written. */
  let lastMeaningful = "";
  /** A whitespace run was seen and may still become a single space. */
  let pendingSpace = false;

  return (markup: string): string => {
    let result = "";
    let index = 0;

    while (index < markup.length) {
      const char = markup[index];

      if (char === "<") {
        const end = markup.indexOf(">", index);
        const stop = end === -1 ? markup.length : end + 1;
        const tag = minifyTag(markup.slice(index, stop));
        // Whitespace between two tags is layout only and disappears.
        if (pendingSpace && lastMeaningful !== ">") result += " ";
        pendingSpace = false;
        result += tag;
        lastMeaningful = tag[tag.length - 1] ?? lastMeaningful;
        index = stop;
        continue;
      }

      const whitespace = /^\s+/u.exec(markup.slice(index));
      if (whitespace) {
        index += whitespace[0].length;
        pendingSpace = true;
        continue;
      }

      if (pendingSpace) {
        result += " ";
        pendingSpace = false;
      }
      result += char;
      lastMeaningful = char;
      index += 1;
    }

    return result;
  };
}

export function minifyHtml(source: string, options: HtmlMinifyOptions): HtmlMinifyResult {
  const segments = splitHtml(source);
  const pieces: string[] = [];
  const collapseMarkup = createMarkupCollapser();

  for (const segment of segments) {
    if (segment.kind === "comment") {
      if (!options.removeComments) pieces.push(segment.value);
      continue;
    }
    if (segment.kind === "protected") {
      if (segment.tag === "style" && options.minifyCss) {
        pieces.push(segment.value.replace(/>([\s\S]*?)</u, (_match, body: string) => `>${minifyCss(body)}<`));
        continue;
      }
      if (segment.tag === "script" && options.minifyJs) {
        pieces.push(segment.value.replace(/>([\s\S]*?)</u, (_match, body: string) => `>${minifyJs(body)}<`));
        continue;
      }
      pieces.push(segment.value);
      continue;
    }

    let markup = segment.value;
    if (options.collapseWhitespace) markup = collapseMarkup(markup);
    pieces.push(markup);
  }

  let html = pieces.join("");
  if (options.minifyCss) {
    html = html.replace(/style="([^"]*)"/gu, (_match, body: string) => `style="${minifyCss(body)}"`);
  }

  const originalBytes = new TextEncoder().encode(source).length;
  const minifiedBytes = new TextEncoder().encode(html).length;
  const savedBytes = originalBytes - minifiedBytes;
  const savedPercent = originalBytes > 0 ? Math.round((savedBytes / originalBytes) * 1000) / 10 : 0;

  return { html, originalBytes, minifiedBytes, savedBytes, savedPercent };
}

export const HTML_SAMPLE = `<!DOCTYPE html>
<html lang="en">
  <head>
    <!-- page title -->
    <meta charset="utf-8">
    <title>Demo</title>
    <style>
      body { color: #222; margin: 0; }
    </style>
  </head>
  <body>
    <h1>Hello</h1>
    <p>Some text   with    spaces.</p>
    <pre>keep    this</pre>
    <script>
      // a comment
      var x = 1;
    </script>
  </body>
</html>`;
