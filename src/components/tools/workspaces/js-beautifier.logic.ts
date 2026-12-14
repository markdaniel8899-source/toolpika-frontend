/**
 * Pure JavaScript beautifier.
 *
 * The source is tokenised first (strings, templates, comments, regular
 * expressions and punctuation are all recognised), then the token stream is
 * re-indented. Working on tokens instead of raw characters is what keeps a
 * brace inside a string from changing the indentation of the whole file.
 */

export type BraceStyle = "same-line" | "next-line";

export interface JsBeautifyOptions {
  /** Spaces per indentation level. */
  indent: 2 | 4;
  /** Whether the opening brace stays on the previous line. */
  braceStyle: BraceStyle;
  /** Rewrite \xNN and \uNNNN escapes inside string literals as plain text. */
  unpackEscapes: boolean;
}

export interface JsBeautifyResult {
  code: string;
  originalLines: number;
  outputLines: number;
  expansion: number;
  error?: string;
}

type TokenType = "comment" | "string" | "template" | "regex" | "number" | "name" | "punct";

interface Token {
  type: TokenType;
  value: string;
  newlineBefore?: boolean;
}

const KEYWORDS_BEFORE_REGEX = new Set([
  "return", "typeof", "instanceof", "in", "of", "new", "delete", "void",
  "throw", "case", "do", "else", "yield", "await",
]);

const IDENT_START = /[A-Za-z_$]/u;
const IDENT_PART = /[A-Za-z0-9_$]/u;
const DIGIT = /[0-9]/u;

/** Multi-character operators, longest first, so they tokenise as one unit. */
const MULTI_CHAR_PUNCT = [
  ">>>=", "...", "===", "!==", "**=", "<<=", ">>=", ">>>", "&&=", "||=", "??=",
  "=>", "==", "!=", "<=", ">=", "&&", "||", "??", "?.", "++", "--", "+=", "-=",
  "*=", "/=", "%=", "&=", "|=", "^=", "<<", ">>", "**",
];

/** Turns source text into a flat token list. */
export function tokenizeJs(source: string): Token[] {
  const tokens: Token[] = [];
  let index = 0;

  const lastMeaningful = (): Token | undefined => {
    for (let cursor = tokens.length - 1; cursor >= 0; cursor -= 1) {
      const token = tokens[cursor];
      if (token.type === "comment") continue;
      return token;
    }
    return undefined;
  };

  while (index < source.length) {
    const char = source[index];

    // Whitespace
    if (/\s/u.test(char)) {
      let newline = false;
      while (index < source.length && /\s/u.test(source[index])) {
        if (source[index] === "\n") newline = true;
        index += 1;
      }
      if (newline && tokens.length > 0) {
        tokens[tokens.length - 1].newlineBefore = true;
      }
      continue;
    }

    // Comments
    if (char === "/" && source[index + 1] === "/") {
      const end = source.indexOf("\n", index);
      const stop = end === -1 ? source.length : end;
      tokens.push({ type: "comment", value: source.slice(index, stop) });
      index = stop;
      continue;
    }
    if (char === "/" && source[index + 1] === "*") {
      const end = source.indexOf("*/", index + 2);
      const stop = end === -1 ? source.length : end + 2;
      tokens.push({ type: "comment", value: source.slice(index, stop) });
      index = stop;
      continue;
    }

    // Strings
    if (char === '"' || char === "'") {
      let cursor = index + 1;
      while (cursor < source.length) {
        if (source[cursor] === "\\") {
          cursor += 2;
          continue;
        }
        if (source[cursor] === char) break;
        cursor += 1;
      }
      const stop = Math.min(cursor + 1, source.length);
      tokens.push({ type: "string", value: source.slice(index, stop) });
      index = stop;
      continue;
    }

    // Template literals
    if (char === "`") {
      let cursor = index + 1;
      while (cursor < source.length) {
        if (source[cursor] === "\\") {
          cursor += 2;
          continue;
        }
        if (source[cursor] === "`") break;
        cursor += 1;
      }
      const stop = Math.min(cursor + 1, source.length);
      tokens.push({ type: "template", value: source.slice(index, stop) });
      index = stop;
      continue;
    }

    // Regular expression or division
    if (char === "/") {
      const previous = lastMeaningful();
      const canBeRegex =
        !previous ||
        (previous.type === "punct" && !")]}".includes(previous.value)) ||
        (previous.type === "name" && KEYWORDS_BEFORE_REGEX.has(previous.value));

      if (canBeRegex) {
        let cursor = index + 1;
        let inClass = false;
        let closed = false;
        while (cursor < source.length) {
          const current = source[cursor];
          if (current === "\\") {
            cursor += 2;
            continue;
          }
          if (current === "[") inClass = true;
          else if (current === "]") inClass = false;
          else if (current === "/" && !inClass) {
            closed = true;
            cursor += 1;
            break;
          } else if (current === "\n") break;
          cursor += 1;
        }
        if (closed) {
          while (cursor < source.length && /[a-z]/iu.test(source[cursor])) cursor += 1;
          tokens.push({ type: "regex", value: source.slice(index, cursor) });
          index = cursor;
          continue;
        }
      }

      tokens.push({ type: "punct", value: "/" });
      index += 1;
      continue;
    }

    // Numbers
    if (DIGIT.test(char) || (char === "." && DIGIT.test(source[index + 1] ?? ""))) {
      let cursor = index;
      while (cursor < source.length && /[0-9a-fA-FxXoObBnE._+-]/u.test(source[cursor])) {
        // Stop at a sign that is not part of an exponent.
        const current = source[cursor];
        if ((current === "+" || current === "-") && !/[eE]/u.test(source[cursor - 1] ?? "")) break;
        cursor += 1;
      }
      tokens.push({ type: "number", value: source.slice(index, cursor) });
      index = cursor;
      continue;
    }

    // Identifiers and keywords
    if (IDENT_START.test(char)) {
      let cursor = index;
      while (cursor < source.length && IDENT_PART.test(source[cursor])) cursor += 1;
      tokens.push({ type: "name", value: source.slice(index, cursor) });
      index = cursor;
      continue;
    }

    const operator = MULTI_CHAR_PUNCT.find((candidate) => source.startsWith(candidate, index));
    if (operator) {
      tokens.push({ type: "punct", value: operator });
      index += operator.length;
      continue;
    }

    tokens.push({ type: "punct", value: char });
    index += 1;
  }

  return tokens;
}

/** Rewrites hex and unicode escapes inside a string literal as plain text. */
export function unpackStringEscapes(literal: string): string {
  const quote = literal[0];
  const body = literal.slice(1, literal.endsWith(quote) ? -1 : undefined);
  const unpacked = body.replace(/\\(x[0-9A-Fa-f]{2}|u[0-9A-Fa-f]{4}|u\{[0-9A-Fa-f]{1,6}\})/gu, (match, code: string) => {
    const hex = code.startsWith("x")
      ? code.slice(1)
      : code.startsWith("u{")
        ? code.slice(2, -1)
        : code.slice(1);
    try {
      return String.fromCodePoint(Number.parseInt(hex, 16));
    } catch {
      return match;
    }
  });
  return `${quote}${unpacked}${quote}`;
}

/** Never a space directly before these. */
const NO_SPACE_BEFORE = new Set([",", ";", ")", "]", "}", ".", "++", "--", ":"]);
/** Never a space directly after these. */
const NO_SPACE_AFTER = new Set(["(", "[", "{", ".", "!", "~", "++", "--"]);
/** Keywords that keep a space before an opening parenthesis. */
const KEYWORDS_WITH_SPACE_PAREN = new Set([
  "if", "for", "while", "switch", "catch", "return", "typeof", "function", "do",
  "else", "yield", "await", "new", "delete", "void", "in", "of", "instanceof",
  "throw", "case", "with",
]);
/** Keywords that are followed by a value, so a bracket after them gets a space. */
const KEYWORDS_BEFORE_VALUE = new Set([
  "return", "typeof", "case", "delete", "void", "throw", "yield", "await",
  "else", "do", "new", "in", "of", "instanceof",
]);
/** Punctuation that always acts as a binary operator. */
const BINARY_PUNCT = new Set([
  "=", "+=", "-=", "*=", "/=", "%=", "**=", "<<=", ">>=", ">>>=", "&=", "|=", "^=",
  "&&=", "||=", "??=", "==", "!=", "===", "!==", "<", ">", "<=", ">=", "&&", "||",
  "??", "|", "&", "^", "<<", ">>", ">>>", "=>", "?", ":", "+", "-", "*", "/", "%",
  "**",
]);
/** Punctuation that can act as a unary operator. */
const UNARY_PUNCT = new Set(["+", "-", "!", "~"]);

/** Decides whether a plus or minus sign is a unary prefix or a binary operator. */
function isUnaryAt(tokens: Token[], position: number): boolean {
  const token = tokens[position];
  if (token.type !== "punct" || !UNARY_PUNCT.has(token.value)) return false;

  let cursor = position - 1;
  while (cursor >= 0 && tokens[cursor].type === "comment") cursor -= 1;
  const previous = tokens[cursor];
  if (!previous) return true;
  if (previous.type === "name") return KEYWORDS_BEFORE_VALUE.has(previous.value);
  if (
    previous.type === "number" ||
    previous.type === "string" ||
    previous.type === "template" ||
    previous.type === "regex"
  ) {
    return false;
  }
  if (previous.type === "punct") {
    return !(
      previous.value === ")" ||
      previous.value === "]" ||
      previous.value === "}" ||
      previous.value === "++" ||
      previous.value === "--"
    );
  }
  return true;
}

export function beautifyJs(source: string, options: JsBeautifyOptions): JsBeautifyResult {
  const tokens = tokenizeJs(source);
  const unit = " ".repeat(options.indent);
  const lines: string[] = [];
  let current = "";
  let depth = 0;
  let pendingNewline = false;
  let parenDepth = 0;

  const flush = () => {
    if (current.trim().length > 0) lines.push(current.trimEnd());
    current = "";
  };

  const needsSpaceBetween = (
    left: Token | undefined,
    right: Token,
    leftIsUnary: boolean,
    rightIsUnary: boolean,
  ): boolean => {
    if (!left) return false;

    // A unary operator binds tightly to the value that follows it.
    if (left.type === "punct" && leftIsUnary) return false;
    // Nothing follows these directly.
    if (left.type === "punct" && NO_SPACE_AFTER.has(left.value)) return false;
    // Nothing precedes these directly.
    if (right.type === "punct" && NO_SPACE_BEFORE.has(right.value)) return false;

    // An opening brace starts a block or an object literal.
    if (right.type === "punct" && right.value === "{") {
      return !(left.type === "punct" && (left.value === "(" || left.value === "["));
    }

    // A parenthesis follows a keyword with a space and a call without one.
    if (right.type === "punct" && right.value === "(") {
      if (left.type === "name") return KEYWORDS_WITH_SPACE_PAREN.has(left.value);
      if (left.type === "punct" && BINARY_PUNCT.has(left.value)) return true;
      return false;
    }

    // A bracket follows a keyword with a space and an array or member access
    // without one.
    if (right.type === "punct" && right.value === "[") {
      if (left.type === "name") return KEYWORDS_BEFORE_VALUE.has(left.value);
      if (left.type === "punct" && BINARY_PUNCT.has(left.value)) return true;
      return false;
    }

    // Two words are separated by a space.
    if (left.type === "name" && right.type === "name") return true;

    if (left.type === "punct" && right.type === "punct") {
      if (rightIsUnary) return true;
      return BINARY_PUNCT.has(left.value) || BINARY_PUNCT.has(right.value);
    }

    return true;
  };

  for (let position = 0; position < tokens.length; position += 1) {
    const token = tokens[position];
    const previous = position > 0 ? tokens[position - 1] : undefined;
    const leftIsUnary = previous ? isUnaryAt(tokens, position - 1) : false;
    const rightIsUnary = isUnaryAt(tokens, position);

    if (token.type === "comment") {
      if (token.value.startsWith("//")) {
        if (current.trim().length > 0) flush();
        current = `${unit.repeat(depth)}${token.value.trim()}`;
        flush();
        pendingNewline = false;
        continue;
      }
      if (current.trim().length > 0) {
        if (needsSpaceBetween(previous, token, leftIsUnary, rightIsUnary)) current += " ";
        current += token.value;
      } else {
        current = `${unit.repeat(depth)}${token.value}`;
      }
      flush();
      pendingNewline = false;
      continue;
    }

    if (token.newlineBefore && current.trim().length > 0) {
      flush();
    }
    pendingNewline = false;

    if (token.type === "punct") {
      if (token.value === "{") {
        if (options.braceStyle === "same-line") {
          if (current.trim().length > 0) {
            if (needsSpaceBetween(previous, token, leftIsUnary, rightIsUnary)) current += " ";
            current += "{";
          } else {
            current = `${unit.repeat(depth)}{`;
          }
        } else {
          if (current.trim().length > 0) flush();
          current = `${unit.repeat(depth)}{`;
        }
        depth += 1;
        flush();
        pendingNewline = true;
        continue;
      }
      if (token.value === "}") {
        depth = Math.max(0, depth - 1);
        if (current.trim().length > 0 && current.trim() !== "{") flush();
        current = `${unit.repeat(depth)}}`;
        // A closing brace and its semicolon belong on the same line.
        const next = tokens[position + 1];
        if (next && next.type === "punct" && next.value === ";") {
          current += ";";
          position += 1;
        }
        flush();
        pendingNewline = true;
        continue;
      }
      if (token.value === "(") parenDepth += 1;
      if (token.value === ")") parenDepth = Math.max(0, parenDepth - 1);
      if (token.value === ";") {
        if (current.trim().length > 0) {
          current += ";";
          if (parenDepth === 0) {
            flush();
            pendingNewline = true;
          }
        }
        continue;
      }
      if (current.trim().length === 0) {
        current = `${unit.repeat(depth)}${token.value}`;
        continue;
      }
      if (needsSpaceBetween(previous ?? token, token, leftIsUnary, rightIsUnary)) {
        current += " ";
      }
      current += token.value;
      continue;
    }

    const value =
      token.type === "string" && options.unpackEscapes
        ? unpackStringEscapes(token.value)
        : token.value;

    if (current.trim().length === 0) {
      current = `${unit.repeat(depth)}${value}`;
      continue;
    }
    if (needsSpaceBetween(previous ?? token, token, leftIsUnary, rightIsUnary)) {
      current += " ";
    }
    current += value;
  }

  if (current.trim().length > 0) flush();

  const code = lines.join("\n");
  const originalLines = source.split(/\r?\n/).length;
  const outputLines = code.length > 0 ? code.split("\n").length : 0;
  const expansion =
    originalLines > 0 ? Math.round(((outputLines - originalLines) / originalLines) * 100) : 0;

  return { code, originalLines, outputLines, expansion };
}

export const JS_SAMPLE = `function greet(name,times=1){let out="";for(let i=0;i<times;i++){out+="Hello, "+name+"! ";}return out.trim();}const result=greet("Ada",2);console.log(result);`;
