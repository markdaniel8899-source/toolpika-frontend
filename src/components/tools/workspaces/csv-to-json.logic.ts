/**
 * Pure CSV -> JSON conversion.
 *
 * The parser follows RFC 4180 for quoting so a delimiter inside a quoted
 * field never splits a column. Everything else (delimiter detection, type
 * casting, dot-notation unflattening) is layered on top of that parser.
 */

export type CsvDelimiter = "," | ";" | "\t" | "|";

export type CsvOutputShape = "objects" | "arrays";

export interface CsvToJsonOptions {
  /** "auto" counts candidate delimiters in the first record. */
  delimiter: CsvDelimiter | "auto";
  /** Turn "true", "null" and numeric cells into real JSON types. */
  castTypes: boolean;
  /** Expand "user.name" headers into nested objects. */
  unflatten: boolean;
  /** Array of objects (default) or a plain two-dimensional array. */
  output: CsvOutputShape;
}

export interface CsvToJsonResult {
  json: string;
  rows: number;
  columns: number;
  delimiter: CsvDelimiter;
  headers: string[];
  error?: string;
}

const DELIMITER_LABELS: Record<CsvDelimiter, string> = {
  ",": "comma",
  ";": "semicolon",
  "\t": "tab",
  "|": "pipe",
};

/**
 * Picks the delimiter that appears most often in the first non-empty record.
 * Quotes are respected, so a comma inside a quoted field is ignored.
 */
export function detectDelimiter(text: string): CsvDelimiter {
  const firstLine = text.split(/\r?\n/).find((line) => line.trim().length > 0) ?? "";
  const candidates: CsvDelimiter[] = [",", ";", "\t", "|"];
  const counts = new Map<CsvDelimiter, number>();

  let inQuotes = false;
  for (let index = 0; index < firstLine.length; index += 1) {
    const char = firstLine[index];
    if (char === '"') {
      if (inQuotes && firstLine[index + 1] === '"') {
        index += 1;
        continue;
      }
      inQuotes = !inQuotes;
      continue;
    }
    if (inQuotes) continue;
    const candidate = candidates.find((entry) => entry === char);
    if (candidate) counts.set(candidate, (counts.get(candidate) ?? 0) + 1);
  }

  let best: CsvDelimiter = ",";
  let bestCount = 0;
  for (const candidate of candidates) {
    const count = counts.get(candidate) ?? 0;
    if (count > bestCount) {
      best = candidate;
      bestCount = count;
    }
  }
  return best;
}

/** RFC 4180 parser: handles quoted fields, doubled quotes and embedded newlines. */
export function parseCsvRows(text: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];

    if (inQuotes) {
      if (char === '"') {
        if (text[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += char;
      }
      continue;
    }

    if (char === '"' && field.length === 0) {
      inQuotes = true;
      continue;
    }
    if (char === delimiter) {
      row.push(field);
      field = "";
      continue;
    }
    if (char === "\r") continue;
    if (char === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
      continue;
    }
    field += char;
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows.filter((entry) => entry.length > 1 || entry[0].trim().length > 0);
}

const NUMBER_PATTERN = /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/u;

/** Converts a raw cell into a JSON primitive when the text clearly is one. */
export function castValue(raw: string): string | number | boolean | null {
  const trimmed = raw.trim();
  if (trimmed.length === 0) return "";
  if (trimmed === "true") return true;
  if (trimmed === "false") return false;
  if (trimmed === "null") return null;
  if (NUMBER_PATTERN.test(trimmed)) {
    const value = Number(trimmed);
    if (Number.isFinite(value)) return value;
  }
  return raw;
}

type JsonRecord = Record<string, unknown>;

/**
 * Writes one value at a dotted path, creating intermediate objects.
 * `user.address.city` becomes `{ user: { address: { city: value } } }`.
 */
export function setNested(target: JsonRecord, path: string, value: unknown): void {
  const parts = path.split(".").filter((part) => part.length > 0);
  if (parts.length === 0) return;

  let cursor: JsonRecord = target;
  for (let index = 0; index < parts.length - 1; index += 1) {
    const key = parts[index];
    const existing = cursor[key];
    if (!existing || typeof existing !== "object" || Array.isArray(existing)) {
      cursor[key] = {};
    }
    cursor = cursor[key] as JsonRecord;
  }
  cursor[parts[parts.length - 1]] = value;
}

/** Builds the array-of-objects shape from the header row and the data rows. */
export function buildObjects(
  headers: string[],
  rows: string[][],
  options: Pick<CsvToJsonOptions, "castTypes" | "unflatten">,
): JsonRecord[] {
  return rows.map((row) => {
    const record: JsonRecord = {};
    headers.forEach((header, index) => {
      const raw = row[index] ?? "";
      const value = options.castTypes ? castValue(raw) : raw;
      if (options.unflatten && header.includes(".")) {
        setNested(record, header, value);
      } else {
        record[header] = value;
      }
    });
    return record;
  });
}

/** Builds the plain two-dimensional array shape: header row plus data rows. */
export function buildRows(
  headers: string[],
  rows: string[][],
  options: Pick<CsvToJsonOptions, "castTypes">,
): unknown[][] {
  const head = options.castTypes ? headers.map((header) => castValue(header)) : headers;
  const body = rows.map((row) =>
    row.map((cell) => (options.castTypes ? castValue(cell) : cell)),
  );
  return [head, ...body];
}

export function convertCsvToJson(
  text: string,
  options: CsvToJsonOptions,
): CsvToJsonResult {
  const delimiter = options.delimiter === "auto" ? detectDelimiter(text) : options.delimiter;
  const parsed = parseCsvRows(text, delimiter);

  if (parsed.length === 0) {
    return {
      json: "",
      rows: 0,
      columns: 0,
      delimiter,
      headers: [],
      error: "empty",
    };
  }

  const headers = parsed[0].map((header, index) => {
    const name = header.trim();
    return name.length > 0 ? name : `column_${index + 1}`;
  });
  const dataRows = parsed.slice(1);

  const payload =
    options.output === "arrays"
      ? buildRows(headers, dataRows, options)
      : buildObjects(headers, dataRows, options);

  return {
    json: JSON.stringify(payload, null, 2),
    rows: dataRows.length,
    columns: headers.length,
    delimiter,
    headers,
  };
}

export function delimiterLabel(delimiter: CsvDelimiter): string {
  return DELIMITER_LABELS[delimiter];
}

export const CSV_SAMPLE = [
  "user.name,user.email,active,plan,score",
  "Ada Lovelace,ada@example.com,true,pro,98.5",
  "Grace Hopper,grace@example.com,false,free,87",
].join("\n");
