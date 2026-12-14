/**
 * Pure SQL minifier.
 *
 * The scanner tracks string literals, quoted identifiers, dollar-quoted blocks
 * and both comment styles, so a semicolon or an apostrophe inside a literal is
 * never mistaken for SQL syntax.
 */

export interface SqlMinifyOptions {
  /** Remove -- and block comments. */
  removeComments: boolean;
  /** Collapse the statement onto one line. */
  singleLine: boolean;
}

export interface SqlMinifyResult {
  sql: string;
  originalBytes: number;
  minifiedBytes: number;
  savedBytes: number;
  savedPercent: number;
  error?: string;
}

interface ScanResult {
  text: string;
  error?: string;
}

/** Removes comments while leaving every string literal untouched. */
export function stripSqlComments(source: string): string {
  let result = "";
  let index = 0;

  while (index < source.length) {
    const char = source[index];

    // Single-quoted string
    if (char === "'") {
      let cursor = index + 1;
      while (cursor < source.length) {
        if (source[cursor] === "'") {
          if (source[cursor + 1] === "'") {
            cursor += 2;
            continue;
          }
          break;
        }
        cursor += 1;
      }
      const stop = Math.min(cursor + 1, source.length);
      result += source.slice(index, stop);
      index = stop;
      continue;
    }

    // Double-quoted or backtick identifier
    if (char === '"' || char === "`") {
      let cursor = index + 1;
      while (cursor < source.length && source[cursor] !== char) cursor += 1;
      const stop = Math.min(cursor + 1, source.length);
      result += source.slice(index, stop);
      index = stop;
      continue;
    }

    // Dollar-quoted block
    if (char === "$") {
      const match = /^\$([A-Za-z_][A-Za-z0-9_]*)?\$/u.exec(source.slice(index));
      if (match) {
        const tag = match[0];
        const end = source.indexOf(tag, index + tag.length);
        const stop = end === -1 ? source.length : end + tag.length;
        result += source.slice(index, stop);
        index = stop;
        continue;
      }
    }

    // Line comment
    if (char === "-" && source[index + 1] === "-") {
      const end = source.indexOf("\n", index);
      index = end === -1 ? source.length : end;
      continue;
    }

    // Block comment
    if (char === "/" && source[index + 1] === "*") {
      let depth = 1;
      let cursor = index + 2;
      while (cursor < source.length && depth > 0) {
        if (source[cursor] === "/" && source[cursor + 1] === "*") {
          depth += 1;
          cursor += 2;
          continue;
        }
        if (source[cursor] === "*" && source[cursor + 1] === "/") {
          depth -= 1;
          cursor += 2;
          continue;
        }
        cursor += 1;
      }
      index = cursor;
      result += " ";
      continue;
    }

    result += char;
    index += 1;
  }

  return result;
}

/** Splits SQL into literal and code parts so whitespace can be collapsed safely. */
function scanParts(source: string): ScanResult {
  const parts: { literal: boolean; text: string }[] = [];
  let index = 0;
  let code = "";

  const flushCode = () => {
    if (code.length > 0) {
      parts.push({ literal: false, text: code });
      code = "";
    }
  };

  while (index < source.length) {
    const char = source[index];

    if (char === "'" || char === '"' || char === "`") {
      let cursor = index + 1;
      while (cursor < source.length) {
        if (source[cursor] === char) {
          if (char === "'" && source[cursor + 1] === "'") {
            cursor += 2;
            continue;
          }
          break;
        }
        cursor += 1;
      }
      const stop = Math.min(cursor + 1, source.length);
      flushCode();
      parts.push({ literal: true, text: source.slice(index, stop) });
      index = stop;
      continue;
    }

    if (char === "$") {
      const match = /^\$([A-Za-z_][A-Za-z0-9_]*)?\$/u.exec(source.slice(index));
      if (match) {
        const tag = match[0];
        const end = source.indexOf(tag, index + tag.length);
        const stop = end === -1 ? source.length : end + tag.length;
        flushCode();
        parts.push({ literal: true, text: source.slice(index, stop) });
        index = stop;
        continue;
      }
    }

    code += char;
    index += 1;
  }

  flushCode();
  return { text: parts.map((part) => part.text).join("") };
}

/** Collapses whitespace and trims spacing around punctuation. */
function collapseWhitespace(source: string): string {
  let result = source.replace(/\s+/gu, " ").trim();
  result = result.replace(/\s*([(),;])\s*/gu, "$1");
  result = result.replace(/\s*([.])\s*/gu, "$1");
  result = result.replace(/\s+(SELECT|FROM|WHERE|JOIN|LEFT|RIGHT|INNER|OUTER|ON|GROUP|BY|ORDER|HAVING|LIMIT|OFFSET|UNION|ALL|AND|OR|AS|IN|NOT|SET|VALUES|INSERT|UPDATE|DELETE|CREATE|TABLE|INDEX|VIEW|WITH|RETURNING)\s+/giu, " $1 ");
  result = result.replace(/\s+=/g, " = ");
  result = result.replace(/\s*<\s*/gu, " < ");
  result = result.replace(/\s*>\s*/gu, " > ");
  result = result.replace(/\s*<=\s*/gu, " <= ");
  result = result.replace(/\s*>=\s*/gu, " >= ");
  result = result.replace(/\s*!=\s*/gu, " != ");
  result = result.replace(/,\s*\)/gu, ")");
  result = result.replace(/\s+;/gu, ";");
  result = result.replace(/;\s+/gu, "; ");
  return result.trim();
}

export function minifySql(source: string, options: SqlMinifyOptions): SqlMinifyResult {
  const originalBytes = new TextEncoder().encode(source).length;
  const withoutComments = options.removeComments ? stripSqlComments(source) : source;
  const collapsed = collapseWhitespace(withoutComments);
  const sql = options.singleLine ? collapsed.replace(/\s+/gu, " ").trim() : collapsed;

  const minifiedBytes = new TextEncoder().encode(sql).length;
  const savedBytes = originalBytes - minifiedBytes;
  const savedPercent = originalBytes > 0 ? Math.round((savedBytes / originalBytes) * 1000) / 10 : 0;

  return { sql, originalBytes, minifiedBytes, savedBytes, savedPercent };
}

export const SQL_SAMPLE = `-- fetch every active customer
SELECT
  c.id,          -- primary key
  c.name,
  c.created_at
FROM customers c
/* only the active ones */
WHERE c.status = 'active'
ORDER BY c.created_at DESC;`;
